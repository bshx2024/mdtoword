const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');

// Import core services
const MarkdownProcessor = require('./services/MarkdownProcessor');
const DocxGenerator = require('./services/DocxGenerator');

const app = express();
const PORT = process.env.PORT || 3001;

// In-memory storage for conversion tasks (will be replaced with proper storage later)
const conversionTasks = new Map();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '../uploads');
const ensureUploadsDir = async () => {
  try {
    await fs.access(uploadsDir);
  } catch (error) {
    await fs.mkdir(uploadsDir, { recursive: true });
  }
};
ensureUploadsDir();

// File cleanup configuration
const CLEANUP_INTERVAL = 60 * 60 * 1000; // 1 hour
const MAX_FILE_AGE = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Clean up old uploaded files and completed task files
 */
const cleanupOldFiles = async () => {
  try {
    const now = Date.now();
    const files = await fs.readdir(uploadsDir);
    let cleanedCount = 0;

    for (const file of files) {
      const filePath = path.join(uploadsDir, file);
      try {
        const stats = await fs.stat(filePath);
        const age = now - stats.mtime.getTime();

        // Delete files older than MAX_FILE_AGE
        if (age > MAX_FILE_AGE) {
          await fs.unlink(filePath);
          cleanedCount++;
        }
      } catch (error) {
        console.warn(`Failed to process file ${file} during cleanup:`, error.message);
      }
    }

    if (cleanedCount > 0) {
      console.log(`Cleaned up ${cleanedCount} old files`);
    }
  } catch (error) {
    console.error('File cleanup error:', error);
  }
};

/**
 * Clean up files associated with completed/failed tasks
 */
const cleanupTaskFiles = async (taskId) => {
  try {
    const task = conversionTasks.get(taskId);
    if (!task) return;

    // Clean up uploaded file
    if (task.filePath) {
      await fs.unlink(task.filePath).catch(() => {});
    }

    // Clean up result file
    if (task.result && task.result.filePath) {
      await fs.unlink(task.result.filePath).catch(() => {});
    }
  } catch (error) {
    console.error(`Failed to cleanup files for task ${taskId}:`, error);
  }
};

// Start cleanup interval
setInterval(cleanupOldFiles, CLEANUP_INTERVAL);

// Initialize core services
const markdownProcessor = new MarkdownProcessor();
const docxGenerator = new DocxGenerator();

// Conversion queue management
let isProcessing = false;
const conversionQueue = [];

/**
 * Process conversion queue
 */
const processConversionQueue = async () => {
  if (isProcessing || conversionQueue.length === 0) {
    return;
  }

  isProcessing = true;

  try {
    while (conversionQueue.length > 0) {
      const taskId = conversionQueue.shift();
      await processConversion(taskId);
    }
  } catch (error) {
    console.error('Queue processing error:', error);
  } finally {
    isProcessing = false;
  }
};

/**
 * Process individual conversion task
 * @param {string} taskId - Task ID to process
 */
const processConversion = async (taskId) => {
  const task = conversionTasks.get(taskId);
  if (!task || task.status !== 'pending') {
    return;
  }

  try {
    // Update status to processing
    task.status = 'processing';
    task.progress = 10;
    task.startedAt = new Date();

    console.log(`Starting conversion for task ${taskId}`);

    // Step 1: Parse Markdown content
    task.progress = 30;
    const parsedMarkdown = markdownProcessor.parse(task.content);

    // Step 2: Generate Word document
    task.progress = 60;
    const docxBuffer = await docxGenerator.generate(parsedMarkdown, task.options);

    // Step 3: Save generated file
    task.progress = 90;
    const outputDir = path.join(__dirname, '../uploads');
    const outputFileName = `converted-${taskId}.docx`;
    const outputPath = path.join(outputDir, outputFileName);

    await fs.writeFile(outputPath, docxBuffer);

    // Step 4: Update task with result
    task.status = 'completed';
    task.progress = 100;
    task.completedAt = new Date();
    task.result = {
      fileName: outputFileName,
      filePath: outputPath,
      fileSize: docxBuffer.length,
      originalFileName: task.originalFileName
    };

    console.log(`Conversion completed for task ${taskId}`);

    // Clean up uploaded file after successful conversion
    if (task.filePath) {
      await fs.unlink(task.filePath).catch(() => {});
    }

  } catch (error) {
    console.error(`Conversion failed for task ${taskId}:`, error);

    // Update task with error
    task.status = 'failed';
    task.error = {
      message: error.message,
      code: 'CONVERSION_ERROR',
      details: error.stack
    };
    task.completedAt = new Date();

    // Clean up uploaded file on error
    if (task.filePath) {
      await fs.unlink(task.filePath).catch(() => {});
    }
  }
};

/**
 * Add task to conversion queue
 * @param {string} taskId - Task ID to add to queue
 */
const addToConversionQueue = (taskId) => {
  if (!conversionQueue.includes(taskId)) {
    conversionQueue.push(taskId);
    // Start processing queue if not already running
    setImmediate(processConversionQueue);
  }
};

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // Generate unique filename with original extension
    const uniqueName = uuidv4() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1 // Only one file at a time
  },
  fileFilter: function (req, file, cb) {
    // Validate file type
    const allowedTypes = [
      'text/markdown',
      'text/plain',
      'application/octet-stream' // For .md files that might not have proper mime type
    ];

    // Check by mime type
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }

    // Check by file extension
    const allowedExtensions = ['.md', '.markdown', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
      return;
    }

    cb(new Error('只支持 Markdown 文件 (.md, .markdown, .txt)'), false);
  }
});

// Request logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  const method = req.method;
  const url = req.url;
  const ip = req.ip || req.connection.remoteAddress;

  console.log(`[${timestamp}] ${method} ${url} - IP: ${ip}`);

  // Log request body for POST requests (but not for file uploads)
  if (method === 'POST' && !req.headers['content-type']?.includes('multipart/form-data')) {
    console.log(`[${timestamp}] Request body:`, req.body);
  }

  next();
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Basic health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Markdown to Word Converter Backend is running' });
});

// API Routes

// POST /api/convert - Convert Markdown to Word (supports both text and file upload)
app.post('/api/convert', upload.single('file'), async (req, res) => {
  try {
    const taskId = uuidv4();
    let content = null;
    let inputType = 'text';
    let originalFileName = null;

    // Handle file upload
    if (req.file) {
      inputType = 'file';
      originalFileName = req.file.originalname;

      try {
        // Read uploaded file content
        content = await fs.readFile(req.file.path, 'utf8');

        // Validate file content
        if (!content || content.trim().length === 0) {
          // Clean up uploaded file
          await fs.unlink(req.file.path).catch(() => {});

          return res.status(400).json({
            success: false,
            error: {
              code: 'EMPTY_FILE',
              message: '上传的文件为空',
              details: '请选择包含 Markdown 内容的文件'
            }
          });
        }
      } catch (fileError) {
        // Clean up uploaded file
        await fs.unlink(req.file.path).catch(() => {});

        return res.status(400).json({
          success: false,
          error: {
            code: 'FILE_READ_ERROR',
            message: '无法读取上传的文件',
            details: fileError.message
          }
        });
      }
    } else {
      // Handle text content
      const { content: textContent, options = {} } = req.body;

      if (!textContent || typeof textContent !== 'string' || textContent.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_INPUT',
            message: '请提供有效的 Markdown 内容',
            details: 'content 字段是必需的且必须是非空字符串'
          }
        });
      }

      content = textContent;
    }

    // Parse options
    let options = {};
    try {
      options = JSON.parse(req.body.options || '{}');
    } catch (e) {
      options = {};
    }

    // Create conversion task
    const task = {
      id: taskId,
      status: 'pending',
      inputType: inputType,
      content: content,
      filePath: req.file ? req.file.path : null,
      originalFileName: originalFileName,
      options: {
        preserveImages: options.preserveImages || false,
        tableStyle: options.tableStyle || 'default',
        codeBlockStyle: options.codeBlockStyle || 'default'
      },
      createdAt: new Date(),
      result: null,
      error: null
    };

    conversionTasks.set(taskId, task);

    // Return task information
    res.json({
      success: true,
      fileId: taskId,
      fileName: `converted-${taskId}.docx`,
      status: 'pending',
      inputType: inputType,
      message: '转换任务已创建，正在处理中...'
    });

    // Start conversion process asynchronously
    setImmediate(() => addToConversionQueue(taskId));

  } catch (error) {
    console.error('Conversion error:', error);

    // Clean up uploaded file if exists
    if (req.file && req.file.path) {
      await fs.unlink(req.file.path).catch(() => {});
    }

    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '服务器内部错误',
        details: error.message
      }
    });
  }
});

// GET /api/status/:fileId - Get conversion status
app.get('/api/status/:fileId', (req, res) => {
  try {
    const { fileId } = req.params;
    
    if (!fileId) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FILE_ID',
          message: '请提供文件 ID',
          details: 'fileId 参数是必需的'
        }
      });
    }

    const task = conversionTasks.get(fileId);
    
    if (!task) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'TASK_NOT_FOUND',
          message: '未找到指定的转换任务',
          details: `任务 ID ${fileId} 不存在或已过期`
        }
      });
    }

    const response = {
      success: true,
      fileId: task.id,
      status: task.status,
      createdAt: task.createdAt,
      inputType: task.inputType
    };

    // Add progress information based on status
    switch (task.status) {
      case 'pending':
        response.progress = 0;
        response.message = '任务等待处理中';
        response.estimatedTime = '预计1-2分钟';
        break;
      case 'processing':
        response.progress = task.progress || 10;
        response.message = '正在转换中...';
        if (task.startedAt) {
          const elapsed = Date.now() - task.startedAt.getTime();
          response.elapsedTime = `${Math.floor(elapsed / 1000)}秒`;
        }
        break;
      case 'completed':
        response.progress = 100;
        response.message = '转换完成';
        response.completedAt = task.completedAt;
        response.downloadUrl = `/api/download/${task.id}`;
        if (task.result) {
          response.fileName = task.result.fileName;
          response.fileSize = task.result.fileSize;
          response.originalFileName = task.result.originalFileName;
        }
        break;
      case 'failed':
        response.progress = 0;
        response.message = '转换失败';
        response.failedAt = task.completedAt;
        response.error = task.error;
        break;
    }

    res.json(response);
    
  } catch (error) {
    console.error('Status check error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '服务器内部错误',
        details: error.message
      }
    });
  }
});

// GET /api/download/:fileId - Download converted file
app.get('/api/download/:fileId', async (req, res) => {
  try {
    const { fileId } = req.params;

    if (!fileId) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FILE_ID',
          message: '请提供文件 ID',
          details: 'fileId 参数是必需的'
        }
      });
    }

    const task = conversionTasks.get(fileId);

    if (!task) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'TASK_NOT_FOUND',
          message: '未找到指定的转换任务',
          details: `任务 ID ${fileId} 不存在或已过期`
        }
      });
    }

    if (task.status !== 'completed') {
      return res.status(400).json({
        success: false,
        error: {
          code: 'FILE_NOT_READY',
          message: '文件尚未准备好下载',
          details: `当前状态: ${task.status}`
        }
      });
    }

    if (!task.result || !task.result.filePath) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: '转换后的文件不存在',
          details: '文件可能已被清理或转换过程中出现错误'
        }
      });
    }

    // Check if result file exists
    try {
      await fs.access(task.result.filePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'FILE_NOT_FOUND',
          message: '转换后的文件不存在',
          details: '文件可能已被清理或转换过程中出现错误'
        }
      });
    }

    // Set appropriate headers for file download
    const fileName = task.result.fileName || `converted-${fileId}.docx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    // Stream the actual file
    res.sendFile(task.result.filePath);

  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '服务器内部错误',
        details: error.message
      }
    });
  }
});

// POST /api/upload - Upload Markdown file (alternative endpoint)
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NO_FILE',
          message: '请选择要上传的文件',
          details: '请在表单中提供 file 字段'
        }
      });
    }

    // Validate file content
    const content = await fs.readFile(req.file.path, 'utf8');

    if (!content || content.trim().length === 0) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({
        success: false,
        error: {
          code: 'EMPTY_FILE',
          message: '上传的文件为空',
          details: '请选择包含 Markdown 内容的文件'
        }
      });
    }

    // Return file information
    res.json({
      success: true,
      fileId: req.file.filename,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      message: '文件上传成功',
      content: content.substring(0, 500) + (content.length > 500 ? '...' : '') // Preview first 500 chars
    });

  } catch (error) {
    console.error('Upload error:', error);

    // Clean up uploaded file
    if (req.file && req.file.path) {
      await fs.unlink(req.file.path).catch(() => {});
    }

    res.status(500).json({
      success: false,
      error: {
        code: 'UPLOAD_ERROR',
        message: '文件上传失败',
        details: error.message
      }
    });
  }
});

// Error classification and logging utility
const logError = (error, context = {}) => {
  const timestamp = new Date().toISOString();
  const errorInfo = {
    timestamp,
    message: error.message,
    stack: error.stack,
    context,
    type: error.constructor.name
  };

  console.error(`[${timestamp}] ERROR:`, errorInfo);

  // In production, you might want to write to a log file
  // fs.appendFile('error.log', JSON.stringify(errorInfo) + '\n');
};

const classifyError = (error) => {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return {
          code: 'FILE_TOO_LARGE',
          message: '文件大小超过限制 (最大 10MB)',
          statusCode: 400
        };
      case 'LIMIT_FILE_COUNT':
        return {
          code: 'TOO_MANY_FILES',
          message: '一次只能上传一个文件',
          statusCode: 400
        };
      case 'LIMIT_UNEXPECTED_FILE':
        return {
          code: 'UNEXPECTED_FILE_FIELD',
          message: '未预期的文件字段',
          statusCode: 400
        };
      default:
        return {
          code: 'UPLOAD_ERROR',
          message: '文件上传错误',
          statusCode: 400
        };
    }
  }

  if (error.message.includes('Content must be a non-empty string')) {
    return {
      code: 'INVALID_MARKDOWN_CONTENT',
      message: 'Markdown 内容无效',
      statusCode: 400
    };
  }

  if (error.message.includes('Failed to parse Markdown content')) {
    return {
      code: 'MARKDOWN_PARSE_ERROR',
      message: 'Markdown 解析失败',
      statusCode: 400
    };
  }

  if (error.message.includes('Failed to generate Word document')) {
    return {
      code: 'DOCX_GENERATION_ERROR',
      message: 'Word 文档生成失败',
      statusCode: 500
    };
  }

  return {
    code: 'INTERNAL_ERROR',
    message: '服务器内部错误',
    statusCode: 500
  };
};

// Unified error handling middleware
app.use((error, req, res, next) => {
  // Log the error
  logError(error, {
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Classify error and send appropriate response
  const errorInfo = classifyError(error);

  res.status(errorInfo.statusCode).json({
    success: false,
    error: {
      code: errorInfo.code,
      message: errorInfo.message,
      details: process.env.NODE_ENV === 'development' ? error.message : undefined,
      timestamp: new Date().toISOString()
    }
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ENDPOINT_NOT_FOUND',
      message: '请求的端点不存在',
      details: `${req.method} ${req.url}`,
      timestamp: new Date().toISOString()
    }
  });
});

// General API info endpoint
app.get('/api', (req, res) => {
  res.json({
    message: 'Markdown to Word Converter API',
    version: '1.0.0',
    endpoints: {
      convert: 'POST /api/convert',
      upload: 'POST /api/upload',
      status: 'GET /api/status/:fileId',
      download: 'GET /api/download/:fileId'
    }
  });
});

// Graceful shutdown handling
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');

  // Clean up any pending tasks
  conversionTasks.clear();
  conversionQueue.length = 0;

  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');

  // Clean up any pending tasks
  conversionTasks.clear();
  conversionQueue.length = 0;

  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`Backend server is running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Upload directory: ${uploadsDir}`);
});

module.exports = { app, conversionTasks };