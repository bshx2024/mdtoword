# 设计文档

## 概述

Markdown 到 Word 转换器是一个基于 Web 的在线工具，采用前后端分离架构。前端提供用户友好的界面用于文件上传和内容输入，后端负责 Markdown 解析和 Word 文档生成。系统设计重点关注格式保留的准确性、大文件处理的性能以及跨设备的用户体验。

## 架构

### 整体架构
```
┌─────────────────┐    HTTP/AJAX    ┌─────────────────┐
│   前端 (SPA)    │ ◄──────────────► │  后端 (Node.js) │
│                 │                 │                 │
│ - 文件上传界面   │                 │ - Express 服务器 │
│ - Markdown 预览 │                 │ - 转换引擎       │
│ - 进度显示      │                 │ - 文件处理       │
│ - 下载管理      │                 │ - 错误处理       │
└─────────────────┘                 └─────────────────┘
                                            │
                                            ▼
                                    ┌─────────────────┐
                                    │   转换库生态     │
                                    │                 │
                                    │ - markdown-it   │
                                    │ - docx          │
                                    │ - 图片处理      │
                                    └─────────────────┘
```

### 技术栈选择

**前端技术栈：**
- HTML5 + CSS3 + Vanilla JavaScript
- Tailwind CSS 用于样式框架
- 原生 File API 用于文件处理
- Fetch API 用于 HTTP 通信

**后端技术栈：**
- Node.js + Express.js
- markdown-it 用于 Markdown 解析
- docx 库用于 Word 文档生成
- multer 用于文件上传处理
- sharp 用于图片处理（如需要）

**选择理由：**
- markdown-it 提供了丰富的插件生态和高度可定制性
- docx 库是纯 JavaScript 实现，无需外部依赖，部署简单
- 避免使用 pandoc 以减少系统依赖和部署复杂性

## 组件和接口

### 前端组件

#### 1. FileUploadComponent
```javascript
class FileUploadComponent {
  // 处理文件选择和拖拽上传
  // 验证文件类型和大小
  // 读取文件内容
}
```

#### 2. MarkdownPreviewComponent
```javascript
class MarkdownPreviewComponent {
  // 实时渲染 Markdown 预览
  // 支持语法高亮
  // 响应式布局
}
```

#### 3. ConversionControlComponent
```javascript
class ConversionControlComponent {
  // 管理转换按钮状态
  // 显示进度指示器
  // 处理转换请求
}
```

#### 4. DownloadManagerComponent
```javascript
class DownloadManagerComponent {
  // 处理文件下载
  // 显示文件信息
  // 管理下载状态
}
```

### 后端接口设计

#### API 端点

**POST /api/convert**
```json
{
  "endpoint": "/api/convert",
  "method": "POST",
  "contentType": "multipart/form-data 或 application/json",
  "request": {
    "file": "File (可选)",
    "content": "string (可选)",
    "options": {
      "preserveImages": "boolean",
      "tableStyle": "string",
      "codeBlockStyle": "string"
    }
  },
  "response": {
    "success": "boolean",
    "fileId": "string",
    "fileName": "string",
    "fileSize": "number",
    "downloadUrl": "string",
    "error": "string (如果失败)"
  }
}
```

**GET /api/download/:fileId**
```json
{
  "endpoint": "/api/download/:fileId",
  "method": "GET",
  "response": "Binary file stream (.docx)"
}
```

**GET /api/status/:fileId**
```json
{
  "endpoint": "/api/status/:fileId",
  "method": "GET",
  "response": {
    "status": "pending|processing|completed|failed",
    "progress": "number (0-100)",
    "error": "string (如果失败)"
  }
}
```

### 核心转换引擎

#### MarkdownProcessor
```javascript
class MarkdownProcessor {
  constructor() {
    this.md = new MarkdownIt({
      html: true,
      linkify: true,
      typographer: true
    });
    
    // 配置插件
    this.md.use(require('markdown-it-table'));
    this.md.use(require('markdown-it-task-lists'));
  }
  
  parse(content) {
    // 解析 Markdown 内容
    // 提取元数据和结构信息
    // 返回结构化数据
  }
}
```

#### DocxGenerator
```javascript
class DocxGenerator {
  constructor() {
    this.docx = require('docx');
  }
  
  generate(parsedContent) {
    // 根据解析结果生成 Word 文档
    // 应用样式和格式
    // 处理图片嵌入
    // 返回 docx buffer
  }
}
```

## 数据模型

### 文件处理流程数据模型

```javascript
// 转换任务模型
const ConversionTask = {
  id: 'string',           // 唯一标识符
  status: 'enum',         // pending, processing, completed, failed
  inputType: 'enum',      // file, text
  originalFileName: 'string',
  content: 'string',      // Markdown 内容
  options: {
    preserveImages: 'boolean',
    tableStyle: 'string',
    codeBlockStyle: 'string'
  },
  result: {
    fileName: 'string',
    fileSize: 'number',
    filePath: 'string',
    downloadUrl: 'string'
  },
  error: 'string',
  createdAt: 'Date',
  completedAt: 'Date'
};

// Markdown 解析结果模型
const ParsedMarkdown = {
  metadata: {
    title: 'string',
    headingCount: 'number',
    imageCount: 'number',
    tableCount: 'number'
  },
  content: [
    {
      type: 'heading|paragraph|list|table|code|image',
      level: 'number',      // 用于标题层级
      content: 'string',
      attributes: 'object', // 样式属性
      children: 'array'     // 嵌套内容
    }
  ]
};
```

## 错误处理

### 错误分类和处理策略

#### 1. 输入验证错误
- 文件格式不支持
- 文件大小超限
- 内容为空

**处理策略：** 前端预验证 + 后端二次验证，提供具体错误信息

#### 2. 解析错误
- Markdown 语法错误
- 不支持的 Markdown 扩展
- 编码问题

**处理策略：** 容错解析，跳过不支持的语法，记录警告信息

#### 3. 转换错误
- 内存不足
- 图片处理失败
- 文档生成失败

**处理策略：** 分段处理大文件，提供降级方案，详细错误日志

#### 4. 系统错误
- 网络连接问题
- 服务器错误
- 存储空间不足

**处理策略：** 重试机制，优雅降级，用户友好的错误提示

### 错误响应格式
```javascript
const ErrorResponse = {
  success: false,
  error: {
    code: 'string',        // ERROR_FILE_TOO_LARGE, ERROR_INVALID_FORMAT
    message: 'string',     // 用户友好的错误信息
    details: 'string',     // 技术细节（可选）
    suggestions: ['string'] // 解决建议
  }
};
```

## 测试策略

### 单元测试
- Markdown 解析器测试
- Word 文档生成器测试
- 文件处理工具测试
- API 端点测试

### 集成测试
- 完整转换流程测试
- 文件上传和下载测试
- 错误处理流程测试

### 性能测试
- 大文件处理测试（10MB+）
- 并发用户测试
- 内存使用监控

### 兼容性测试
- 不同浏览器测试
- 移动设备响应式测试
- 各种 Markdown 语法测试

### 测试用例覆盖

#### Markdown 格式测试用例
1. 标题层级测试（H1-H6）
2. 文本格式测试（粗体、斜体、删除线）
3. 列表测试（有序、无序、嵌套）
4. 表格测试（简单表格、复杂表格、对齐）
5. 代码测试（行内代码、代码块、语法高亮）
6. 链接测试（内联链接、引用链接）
7. 图片测试（本地图片、网络图片）
8. 引用块测试
9. 分隔线测试
10. 混合格式测试

#### 边界条件测试
1. 空文件处理
2. 超大文件处理
3. 特殊字符处理
4. 不同编码格式
5. 损坏的 Markdown 语法

## 性能优化

### 前端优化
- 文件分块上传（大文件）
- 虚拟滚动（长文档预览）
- 防抖处理（实时预览）
- 资源懒加载

### 后端优化
- 流式处理大文件
- 内存池管理
- 缓存机制（解析结果）
- 异步处理队列

### 部署优化
- CDN 静态资源分发
- Gzip 压缩
- HTTP/2 支持
- 负载均衡（如需要）