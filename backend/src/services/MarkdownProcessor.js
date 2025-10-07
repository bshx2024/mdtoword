const MarkdownIt = require('markdown-it');
const markdownItTaskLists = require('markdown-it-task-lists');
const markdownItAnchor = require('markdown-it-anchor');

/**
 * MarkdownProcessor 类负责解析 Markdown 内容并提取结构化数据
 * 支持标题、段落、列表、表格、代码块、链接、图片等格式
 */
class MarkdownProcessor {
  constructor() {
    // 初始化 markdown-it 实例，启用 HTML 标签、链接识别和排版优化
    this.md = new MarkdownIt({
      html: true,        // 允许 HTML 标签
      linkify: true,     // 自动识别链接
      typographer: true, // 启用排版优化
      breaks: false      // 不将换行符转换为 <br>
    });

    // 配置插件
    this.setupPlugins();
    
    // 自定义渲染规则
    this.setupCustomRules();
  }

  /**
   * 配置 markdown-it 插件
   */
  setupPlugins() {
    // 启用内置表格支持
    this.md.enable(['table']);
    
    // 任务列表支持
    this.md.use(markdownItTaskLists, {
      enabled: true,
      label: true,
      labelAfter: true
    });
    
    // 锚点支持（用于标题）
    this.md.use(markdownItAnchor, {
      permalink: false // 不生成永久链接
    });
  }

  /**
   * 设置自定义渲染规则以提取结构化数据
   */
  setupCustomRules() {
    // 存储解析过程中的元数据
    this.parseContext = {
      headings: [],
      images: [],
      tables: [],
      codeBlocks: [],
      links: [],
      lists: []
    };

    // 自定义标题渲染规则
    const originalHeadingOpen = this.md.renderer.rules.heading_open || function(tokens, idx, options, env, renderer) {
      return renderer.renderToken(tokens, idx, options);
    };

    this.md.renderer.rules.heading_open = (tokens, idx, options, env, renderer) => {
      const token = tokens[idx];
      const level = parseInt(token.tag.substring(1)); // h1 -> 1, h2 -> 2, etc.
      
      // 查找对应的标题内容
      let content = '';
      for (let i = idx + 1; i < tokens.length; i++) {
        if (tokens[i].type === 'heading_close') break;
        if (tokens[i].type === 'inline') {
          content = tokens[i].content;
          break;
        }
      }

      this.parseContext.headings.push({
        level,
        content,
        tag: token.tag
      });

      return originalHeadingOpen(tokens, idx, options, env, renderer);
    };

    // 自定义图片渲染规则
    const originalImage = this.md.renderer.rules.image || function(tokens, idx, options, env, renderer) {
      return renderer.renderToken(tokens, idx, options);
    };

    this.md.renderer.rules.image = (tokens, idx, options, env, renderer) => {
      const token = tokens[idx];
      const src = token.attrGet('src');
      const alt = token.content;
      const title = token.attrGet('title');

      this.parseContext.images.push({
        src,
        alt,
        title
      });

      return originalImage(tokens, idx, options, env, renderer);
    };

    // 自定义表格渲染规则
    const originalTableOpen = this.md.renderer.rules.table_open || function(tokens, idx, options, env, renderer) {
      return renderer.renderToken(tokens, idx, options);
    };

    this.md.renderer.rules.table_open = (tokens, idx, options, env, renderer) => {
      // 解析表格结构
      const tableData = this.extractTableData(tokens, idx);
      this.parseContext.tables.push(tableData);

      return originalTableOpen(tokens, idx, options, env, renderer);
    };

    // 自定义代码块渲染规则
    const originalCodeBlock = this.md.renderer.rules.code_block || function(tokens, idx, options, env, renderer) {
      return renderer.renderToken(tokens, idx, options);
    };

    this.md.renderer.rules.code_block = (tokens, idx, options, env, renderer) => {
      const token = tokens[idx];
      this.parseContext.codeBlocks.push({
        content: token.content,
        language: null,
        type: 'code_block'
      });

      return originalCodeBlock(tokens, idx, options, env, renderer);
    };

    // 自定义围栏代码块渲染规则
    const originalFenceBlock = this.md.renderer.rules.fence || function(tokens, idx, options, env, renderer) {
      return renderer.renderToken(tokens, idx, options);
    };

    this.md.renderer.rules.fence = (tokens, idx, options, env, renderer) => {
      const token = tokens[idx];
      this.parseContext.codeBlocks.push({
        content: token.content,
        language: token.info || null,
        type: 'fence'
      });

      return originalFenceBlock(tokens, idx, options, env, renderer);
    };
  }

  /**
   * 解析 Markdown 内容并返回结构化数据
   * @param {string} content - Markdown 内容
   * @returns {Object} 解析结果，包含 HTML 和结构化数据
   */
  parse(content) {
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      throw new Error('Content must be a non-empty string');
    }

    // 重置解析上下文
    this.parseContext = {
      headings: [],
      images: [],
      tables: [],
      codeBlocks: [],
      links: [],
      lists: []
    };

    try {
      // 解析 Markdown 内容
      const html = this.md.render(content);
      
      // 提取链接信息
      this.extractLinks(content);
      
      // 提取列表信息
      this.extractLists(content);

      // 生成元数据
      const metadata = this.generateMetadata(content);

      return {
        html,
        metadata,
        structure: this.parseContext,
        originalContent: content
      };
    } catch (error) {
      throw new Error(`Failed to parse Markdown content: ${error.message}`);
    }
  }

  /**
   * 提取表格数据
   * @param {Array} tokens - markdown-it tokens
   * @param {number} startIdx - 表格开始位置
   * @returns {Object} 表格数据
   */
  extractTableData(tokens, startIdx) {
    const tableData = {
      headers: [],
      rows: [],
      alignment: []
    };

    let currentRow = [];
    let isHeader = true;

    for (let i = startIdx; i < tokens.length; i++) {
      const token = tokens[i];

      if (token.type === 'table_close') {
        break;
      }

      if (token.type === 'th_open' || token.type === 'td_open') {
        // 获取单元格内容
        const cellContent = this.getCellContent(tokens, i);
        currentRow.push(cellContent);
      }

      if (token.type === 'tr_close') {
        if (isHeader && currentRow.length > 0) {
          tableData.headers = [...currentRow];
          isHeader = false;
        } else if (currentRow.length > 0) {
          tableData.rows.push([...currentRow]);
        }
        currentRow = [];
      }
    }

    return tableData;
  }

  /**
   * 获取表格单元格内容
   * @param {Array} tokens - markdown-it tokens
   * @param {number} startIdx - 单元格开始位置
   * @returns {string} 单元格内容
   */
  getCellContent(tokens, startIdx) {
    let content = '';
    for (let i = startIdx + 1; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type === 'th_close' || token.type === 'td_close') {
        break;
      }
      if (token.type === 'inline') {
        content += token.content;
      }
    }
    return content;
  }

  /**
   * 提取链接信息
   * @param {string} content - Markdown 内容
   */
  extractLinks(content) {
    // 匹配内联链接 [text](url)
    const inlineLinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
    let match;

    while ((match = inlineLinkRegex.exec(content)) !== null) {
      this.parseContext.links.push({
        text: match[1],
        url: match[2],
        type: 'inline'
      });
    }

    // 匹配引用链接 [text][ref]
    const refLinkRegex = /\[([^\]]+)\]\[([^\]]*)\]/g;
    while ((match = refLinkRegex.exec(content)) !== null) {
      this.parseContext.links.push({
        text: match[1],
        ref: match[2] || match[1],
        type: 'reference'
      });
    }
  }

  /**
   * 提取列表信息
   * @param {string} content - Markdown 内容
   */
  extractLists(content) {
    const lines = content.split('\n');
    let currentList = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();

      // 检测有序列表
      const orderedMatch = trimmedLine.match(/^(\d+)\.\s+(.+)/);
      if (orderedMatch) {
        if (!currentList || currentList.type !== 'ordered') {
          currentList = {
            type: 'ordered',
            items: [],
            startLine: i
          };
          this.parseContext.lists.push(currentList);
        }
        currentList.items.push({
          number: parseInt(orderedMatch[1]),
          content: orderedMatch[2]
        });
        continue;
      }

      // 检测任务列表 - 必须在无序列表之前检测
      const taskMatch = trimmedLine.match(/^[-*+]\s+\[([ xX])\]\s+(.+)/);
      if (taskMatch) {
        if (!currentList || currentList.type !== 'task') {
          currentList = {
            type: 'task',
            items: [],
            startLine: i
          };
          this.parseContext.lists.push(currentList);
        }
        currentList.items.push({
          checked: taskMatch[1].toLowerCase() === 'x',
          content: taskMatch[2]
        });
        continue;
      }

      // 检测无序列表
      const unorderedMatch = trimmedLine.match(/^[-*+]\s+(.+)/);
      if (unorderedMatch) {
        if (!currentList || currentList.type !== 'unordered') {
          currentList = {
            type: 'unordered',
            items: [],
            startLine: i
          };
          this.parseContext.lists.push(currentList);
        }
        currentList.items.push({
          content: unorderedMatch[1]
        });
        continue;
      }

      // 如果不是列表项，重置当前列表
      if (trimmedLine && !trimmedLine.match(/^\s/)) {
        currentList = null;
      }
    }
  }

  /**
   * 生成文档元数据
   * @param {string} content - Markdown 内容
   * @returns {Object} 元数据
   */
  generateMetadata(content) {
    const lines = content.split('\n');
    const words = content.split(/\s+/).filter(word => word.length > 0);

    return {
      title: this.extractTitle(),
      wordCount: words.length,
      lineCount: lines.length,
      characterCount: content.length,
      headingCount: this.parseContext.headings.length,
      imageCount: this.parseContext.images.length,
      tableCount: this.parseContext.tables.length,
      codeBlockCount: this.parseContext.codeBlocks.length,
      linkCount: this.parseContext.links.length,
      listCount: this.parseContext.lists.length,
      estimatedReadingTime: Math.ceil(words.length / 200) // 假设每分钟200词
    };
  }

  /**
   * 提取文档标题（第一个 H1 标题）
   * @returns {string} 文档标题
   */
  extractTitle() {
    const firstHeading = this.parseContext.headings.find(h => h.level === 1);
    return firstHeading ? firstHeading.content : 'Untitled Document';
  }

  /**
   * 获取文档大纲（标题结构）
   * @returns {Array} 标题大纲
   */
  getOutline() {
    return this.parseContext.headings.map(heading => ({
      level: heading.level,
      content: heading.content,
      tag: heading.tag
    }));
  }

  /**
   * 验证 Markdown 内容的有效性
   * @param {string} content - Markdown 内容
   * @returns {Object} 验证结果
   */
  validate(content) {
    const issues = [];
    const warnings = [];

    if (!content || content.trim().length === 0) {
      issues.push('Content is empty');
      return { valid: false, issues, warnings };
    }

    // 检查常见问题
    const lines = content.split('\n');
    
    lines.forEach((line, index) => {
      // 检查标题格式
      if (line.match(/^#{7,}/)) {
        warnings.push(`Line ${index + 1}: Heading level too deep (max 6)`);
      }

      // 检查链接格式
      if (line.includes('](') && !line.match(/\[([^\]]*)\]\(([^)]*)\)/)) {
        warnings.push(`Line ${index + 1}: Malformed link syntax`);
      }

      // 检查图片格式
      if (line.includes('![') && !line.match(/!\[([^\]]*)\]\(([^)]*)\)/)) {
        warnings.push(`Line ${index + 1}: Malformed image syntax`);
      }
    });

    return {
      valid: issues.length === 0,
      issues,
      warnings
    };
  }
}

module.exports = MarkdownProcessor;