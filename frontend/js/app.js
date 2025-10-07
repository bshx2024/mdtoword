// Markdown to Word Converter Frontend Application

class MarkdownToWordConverter {
    constructor() {
        this.apiBaseUrl = 'http://localhost:3001/api';
        this.currentFileId = null;
        this.statusCheckInterval = null;
        this.initializeEventListeners();
    }

    initializeEventListeners() {
        // File input events
        const fileInput = document.getElementById('file-input');
        const selectFileBtn = document.getElementById('select-file-btn');
        const fileUploadArea = document.getElementById('file-upload-area');

        selectFileBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

        // Drag and drop events
        fileUploadArea.addEventListener('dragover', (e) => this.handleDragOver(e));
        fileUploadArea.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        fileUploadArea.addEventListener('drop', (e) => this.handleFileDrop(e));

        // Text input events
        const markdownInput = document.getElementById('markdown-input');
        markdownInput.addEventListener('input', (e) => this.handleTextInput(e));

        // Conversion button
        const convertBtn = document.getElementById('convert-btn');
        convertBtn.addEventListener('click', () => this.handleConvert());

        // Download button
        const downloadBtn = document.getElementById('download-btn');
        downloadBtn.addEventListener('click', () => this.handleDownload());
    }

    handleFileSelect(event) {
        const file = event.target.files[0];
        if (file) {
            this.processFile(file);
        }
    }

    handleDragOver(event) {
        event.preventDefault();
        event.currentTarget.classList.add('drag-over');
    }

    handleDragLeave(event) {
        event.currentTarget.classList.remove('drag-over');
    }

    handleFileDrop(event) {
        event.preventDefault();
        event.currentTarget.classList.remove('drag-over');
        
        const files = event.dataTransfer.files;
        if (files.length > 0) {
            this.processFile(files[0]);
        }
    }

    async processFile(file) {
        // Validate file type
        if (!file.name.endsWith('.md') && !file.name.endsWith('.markdown')) {
            this.showError('请选择有效的 Markdown 文件 (.md 或 .markdown)');
            return;
        }

        // Validate file size (10MB limit)
        if (file.size > 10 * 1024 * 1024) {
            this.showError('文件大小必须小于 10MB');
            return;
        }

        this.showProgress();

        try {
            // Send file to backend for conversion
            const response = await this.sendFileConversionRequest(file);

            if (response.success) {
                this.currentFileId = response.fileId;
                this.showProgress();

                // Update markdown input with file content if available
                if (response.content) {
                    document.getElementById('markdown-input').value = response.content;
                    this.updatePreview(response.content);
                }

                // Start polling for status updates
                this.startStatusPolling();
            } else {
                throw new Error(response.error?.message || '文件上传失败');
            }
        } catch (error) {
            console.error('File processing error:', error);
            this.showError('文件处理失败: ' + error.message);
            this.hideProgress();
        }
    }

    handleTextInput(event) {
        const content = event.target.value;
        this.updatePreview(content);
        
        if (content.trim()) {
            this.enableConvertButton();
        } else {
            this.disableConvertButton();
        }
    }

    updatePreview(content) {
        const previewElement = document.getElementById('markdown-preview');
        
        if (!content.trim()) {
            previewElement.innerHTML = '<p class="text-gray-500 italic">Preview will appear here...</p>';
            return;
        }

        // Basic Markdown to HTML conversion for preview
        // This is a simplified version - the actual conversion will be done on the backend
        let html = content
            .replace(/^### (.*$)/gim, '<h3>$1</h3>')
            .replace(/^## (.*$)/gim, '<h2>$1</h2>')
            .replace(/^# (.*$)/gim, '<h1>$1</h1>')
            .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
            .replace(/\*(.*)\*/gim, '<em>$1</em>')
            .replace(/\n/gim, '<br>');

        previewElement.innerHTML = html;
    }

    enableConvertButton() {
        const convertBtn = document.getElementById('convert-btn');
        convertBtn.disabled = false;
    }

    disableConvertButton() {
        const convertBtn = document.getElementById('convert-btn');
        convertBtn.disabled = true;
    }

    async handleConvert() {
        const content = document.getElementById('markdown-input').value;

        if (!content.trim()) {
            this.showError('请提供 Markdown 内容进行转换');
            return;
        }

        this.showProgress();

        try {
            // Send conversion request to backend
            const response = await this.sendConversionRequest(content);

            if (response.success) {
                this.currentFileId = response.fileId;
                this.showProgress();

                // Start polling for status updates
                this.startStatusPolling();
            } else {
                throw new Error(response.error?.message || '转换请求失败');
            }

        } catch (error) {
            console.error('Conversion error:', error);
            this.showError('转换失败: ' + error.message);
            this.hideProgress();
        }
    }

    async sendConversionRequest(content) {
        const response = await fetch(`${this.apiBaseUrl}/convert`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                content: content,
                options: {}
            })
        });

        return await response.json();
    }

    async sendFileConversionRequest(file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('options', JSON.stringify({}));

        const response = await fetch(`${this.apiBaseUrl}/convert`, {
            method: 'POST',
            body: formData
        });

        return await response.json();
    }

    async handleDownload() {
        if (!this.currentFileId) {
            this.showError('没有可下载的文件');
            return;
        }

        try {
            // Create download link and trigger download
            const downloadUrl = `${this.apiBaseUrl}/download/${this.currentFileId}`;
            const link = document.createElement('a');
            link.href = downloadUrl;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error('Download error:', error);
            this.showError('下载失败: ' + error.message);
        }
    }

    startStatusPolling() {
        if (this.statusCheckInterval) {
            clearInterval(this.statusCheckInterval);
        }

        this.statusCheckInterval = setInterval(async () => {
            await this.checkConversionStatus();
        }, 1000); // Check every second
    }

    stopStatusPolling() {
        if (this.statusCheckInterval) {
            clearInterval(this.statusCheckInterval);
            this.statusCheckInterval = null;
        }
    }

    async checkConversionStatus() {
        if (!this.currentFileId) return;

        try {
            const response = await fetch(`${this.apiBaseUrl}/status/${this.currentFileId}`);
            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error?.message || '状态查询失败');
            }

            this.updateProgress(data);

            // Handle different statuses
            switch (data.status) {
                case 'completed':
                    this.stopStatusPolling();
                    this.showDownloadSection(data);
                    this.hideProgress();
                    break;
                case 'failed':
                    this.stopStatusPolling();
                    this.showError(`转换失败: ${data.error?.message || '未知错误'}`);
                    this.hideProgress();
                    break;
                case 'processing':
                    // Update progress bar
                    const progressPercent = data.progress || 0;
                    this.updateProgressBar(progressPercent, data.message || '正在转换中...');
                    break;
            }

        } catch (error) {
            console.error('Status check error:', error);
            // Don't show error to user for status check failures
            // Just log it and continue polling
        }
    }

    updateProgress(data) {
        // Update progress bar if processing
        if (data.status === 'processing') {
            const progressPercent = data.progress || 0;
            this.updateProgressBar(progressPercent, data.message || '正在转换中...');
        }
    }

    updateProgressBar(percent, message) {
        const progressBar = document.getElementById('progress-bar');
        const progressText = document.getElementById('progress-text');

        if (progressBar && progressText) {
            progressBar.style.width = `${percent}%`;
            progressText.textContent = message;
        }
    }

    showProgress() {
        const progressSection = document.getElementById('progress-section');
        const convertBtn = document.getElementById('convert-btn');
        
        progressSection.classList.remove('hidden');
        convertBtn.disabled = true;
        convertBtn.textContent = 'Converting...';
        
        // Simulate progress
        let progress = 0;
        const progressBar = document.getElementById('progress-bar');
        const progressText = document.getElementById('progress-text');
        
        const interval = setInterval(() => {
            progress += 10;
            progressBar.style.width = progress + '%';
            
            if (progress >= 100) {
                clearInterval(interval);
                progressText.textContent = 'Conversion complete!';
            }
        }, 200);
    }

    hideProgress() {
        const progressSection = document.getElementById('progress-section');
        const convertBtn = document.getElementById('convert-btn');
        
        progressSection.classList.add('hidden');
        convertBtn.disabled = false;
        convertBtn.textContent = 'Convert to Word';
        
        // Reset progress bar
        document.getElementById('progress-bar').style.width = '0%';
        document.getElementById('progress-text').textContent = 'Converting...';
    }

    showDownloadSection(data) {
        const downloadSection = document.getElementById('download-section');
        const fileInfo = document.getElementById('file-info');
        const fileDetails = document.getElementById('file-details');

        // Update file information
        const fileName = data.fileName || `converted-${data.fileId}.docx`;
        const fileSize = data.fileSize ? this.formatFileSize(data.fileSize) : '未知大小';
        const originalFileName = data.originalFileName || 'Markdown 文档';

        fileInfo.textContent = `${originalFileName} 已成功转换为 Word 文档`;
        fileDetails.textContent = `文件名: ${fileName} | 大小: ${fileSize}`;

        downloadSection.classList.remove('hidden');
    }

    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    showError(message) {
        // Simple error display - can be enhanced with a proper modal or toast
        alert('Error: ' + message);
    }
}

// Initialize the application when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new MarkdownToWordConverter();
});