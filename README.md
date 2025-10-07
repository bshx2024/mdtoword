# Markdown to Word Converter

一个在线工具，用于将 Markdown 文件转换为保留格式的 Word 文档。

## 功能特性

- 支持文件上传和文本粘贴两种输入方式
- 实时 Markdown 预览
- 保留 Markdown 格式转换为 Word 文档
- 响应式设计，支持移动设备
- 支持大文件处理

## 技术栈

### 前端
- HTML5 + CSS3 + Vanilla JavaScript
- Tailwind CSS 样式框架
- 响应式设计

### 后端
- Node.js + Express.js
- markdown-it (Markdown 解析)
- docx (Word 文档生成)
- multer (文件上传处理)

## 项目结构

```
├── frontend/                 # 前端代码
│   ├── index.html           # 主页面
│   ├── css/
│   │   └── styles.css       # 自定义样式
│   ├── js/
│   │   └── app.js          # 前端应用逻辑
│   └── package.json        # 前端依赖配置
├── backend/                 # 后端代码
│   ├── src/
│   │   ├── app.js          # Express 应用入口
│   │   ├── controllers/    # API 控制器
│   │   ├── services/       # 业务逻辑服务
│   │   └── utils/          # 工具函数
│   ├── uploads/            # 临时文件存储
│   ├── tests/              # 测试文件
│   └── package.json        # 后端依赖配置
└── README.md               # 项目说明
```

## 安装和启动

### 后端服务

```bash
cd backend
npm install
npm run dev
```

后端服务将在 http://localhost:3001 启动

### 前端服务

```bash
cd frontend
npm install
npm run dev
```

前端服务将在 http://localhost:3000 启动

## 开发说明

### 后端开发
- 使用 `npm run dev` 启动开发服务器（支持热重载）
- 使用 `npm test` 运行测试
- API 端点将在 `/api` 路径下

### 前端开发
- 使用 `npm run dev` 启动本地开发服务器
- 前端使用 Vanilla JavaScript，无需构建步骤
- 样式使用 Tailwind CSS CDN

## API 文档

### 转换 API
- `POST /api/convert` - 转换 Markdown 到 Word
- `GET /api/download/:fileId` - 下载转换后的文件
- `GET /api/status/:fileId` - 查询转换状态

## 支持的 Markdown 格式

- 标题 (H1-H6)
- 文本格式 (粗体、斜体)
- 列表 (有序、无序)
- 表格
- 代码块和行内代码
- 链接
- 图片
- 引用块

## 许可证

MIT License