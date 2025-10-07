const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, UnderlineType, Table, TableRow, TableCell, WidthType, BorderStyle, ExternalHyperlink, ImageRun } = require('docx');
const fs = require('fs');
const path = require('path');

/**
 * DocxGenerator 类负责将解析后的 Markdown 数据转换为 Word 文档
 * 支持标题、段落、列表、表格、代码块等格式的转换
 */
class DocxGenerator {
  constructor() {
    // 默认样式配置
    this.styles = {
      heading1: {
        size: 32, // 16pt
        bold: true,
        color: '2E74B5'
      },
      heading2: {
        size: 28, // 14pt
        bold: true,
        color: '2E74B5'
      },
      heading3: {
        size: 24, // 12pt
        bold: true,
        color: '2E74B5'
      },
      heading4: {
        size: 22, // 11pt
        bold: true,
        color: '2E74B5'
      },
      heading5: {
        size: 20, // 10pt
        bold: true,
        color: '2E74B5'
      },
      heading6: {
        size: 18, // 9pt
        bold: true,
        color: '2E74B5'
      },
      normal: {
        size: 22, // 11pt
        color: '000000'
      },
      code: {
        size: 20, // 10pt
        font: 'Consolas',
        color: '000000'
      }
    };
  }

  /**
   * 生成 Word 文档
   * @param {Object} parsedMarkdown - 解析后的 Markdown 数据
   * @param {Object} options - 生成选项
   * @returns {Promise<Buffer>} Word 文档的 Buffer
   */
  async generate(parsedMarkdown, options = {}) {
    if (!parsedMarkdown) {
      throw new Error('Invalid parsed markdown data');
    }
    
    // Allow empty HTML content
    const html = parsedMarkdown.html || '';

    try {
      // 解析 HTML 内容为文档元素
      const documentElements = this.parseHtmlToElements(html);
      
      // 如果没有内容，添加一个空段落
      if (documentElements.length === 0) {
        documentElements.push(new Paragraph({
          children: [new TextRun({ text: '' })]
        }));
      }
      
      // 创建 Word 文档
      const doc = new Document({
        sections: [{
          properties: {},
          children: documentElements
        }]
      });

      // 生成文档 Buffer
      const buffer = await Packer.toBuffer(doc);
      return buffer;
    } catch (error) {
      throw new Error(`Failed to generate Word document: ${error.message}`);
    }
  }

  /**
   * 解析 HTML 内容为 Word 文档元素
   * @param {string} html - HTML 内容
   * @returns {Array} Word 文档元素数组
   */
  parseHtmlToElements(html) {
    const elements = [];
    
    // 简单的 HTML 解析 - 按行处理
    const lines = html.split('\n');
    let currentParagraph = null;
    let inCodeBlock = false;
    let inList = false;
    let listItems = [];

    for (let line of lines) {
      line = line.trim();
      if (!line) {
        // 空行 - 结束当前段落
        if (currentParagraph) {
          elements.push(currentParagraph);
          currentParagraph = null;
        }
        continue;
      }

      // 处理标题
      const headingMatch = line.match(/^<h([1-6]).*?>(.*?)<\/h[1-6]>$/);
      if (headingMatch) {
        const level = parseInt(headingMatch[1]);
        const content = this.stripHtmlTags(headingMatch[2]);
        elements.push(this.createHeading(content, level));
        continue;
      }

      // 处理代码块
      if (line.includes('<pre><code>')) {
        inCodeBlock = true;
        const codeContent = this.extractCodeContent(line);
        if (codeContent) {
          elements.push(this.createCodeBlock(codeContent));
        }
        continue;
      }

      if (line.includes('</code></pre>')) {
        inCodeBlock = false;
        continue;
      }

      if (inCodeBlock) {
        const codeContent = this.stripHtmlTags(line);
        elements.push(this.createCodeBlock(codeContent));
        continue;
      }

      // 处理表格
      if (line.includes('<table>')) {
        const tableData = this.extractTableFromHtml(html, lines.indexOf(line.trim()));
        if (tableData) {
          elements.push(this.createTable(tableData));
        }
        continue;
      }

      // 处理列表
      if (line.includes('<ul>') || line.includes('<ol>')) {
        inList = true;
        listItems = [];
        continue;
      }

      if (line.includes('</ul>') || line.includes('</ol>')) {
        if (listItems.length > 0) {
          elements.push(...listItems);
        }
        inList = false;
        listItems = [];
        continue;
      }

      if (inList && line.includes('<li>')) {
        const listContent = this.stripHtmlTags(line.replace(/<\/?li>/g, ''));
        listItems.push(this.createListItem(listContent));
        continue;
      }

      // 处理图片
      if (line.includes('<img')) {
        const imageInfo = this.extractImageInfo(line);
        if (imageInfo) {
          // 注意：这里我们创建一个占位符，实际的图片处理需要异步
          elements.push(new Paragraph({
            children: [new TextRun({
              text: `[Image: ${imageInfo.alt || imageInfo.src}]`,
              italics: true,
              color: '666666'
            })]
          }));
        }
        continue;
      }

      // 处理段落
      if (line.includes('<p>')) {
        const paragraphContent = this.stripHtmlTags(line);
        if (paragraphContent) {
          elements.push(this.createParagraph(paragraphContent));
        }
        continue;
      }

      // 处理其他内容
      if (line && !line.match(/^<\/?[^>]+>$/)) {
        const content = this.stripHtmlTags(line);
        if (content) {
          elements.push(this.createParagraph(content));
        }
      }
    }

    return elements;
  }

  /**
   * 创建标题段落
   * @param {string} text - 标题文本
   * @param {number} level - 标题级别 (1-6)
   * @returns {Paragraph} 标题段落
   */
  createHeading(text, level) {
    const headingLevels = {
      1: HeadingLevel.HEADING_1,
      2: HeadingLevel.HEADING_2,
      3: HeadingLevel.HEADING_3,
      4: HeadingLevel.HEADING_4,
      5: HeadingLevel.HEADING_5,
      6: HeadingLevel.HEADING_6
    };

    const styleKey = `heading${level}`;
    const style = this.styles[styleKey] || this.styles.heading6;

    return new Paragraph({
      text: text,
      heading: headingLevels[level] || HeadingLevel.HEADING_6,
      spacing: {
        before: 240, // 12pt
        after: 120   // 6pt
      }
    });
  }

  /**
   * 创建普通段落
   * @param {string} text - 段落文本
   * @returns {Paragraph} 段落
   */
  createParagraph(text) {
    // 解析文本中的格式（粗体、斜体等）
    const textRuns = this.parseTextFormatting(text);
    
    return new Paragraph({
      children: textRuns,
      spacing: {
        after: 120 // 6pt
      }
    });
  }

  /**
   * 创建列表项
   * @param {string} text - 列表项文本
   * @returns {Paragraph} 列表项段落
   */
  createListItem(text) {
    const textRuns = this.parseTextFormatting(text);
    
    return new Paragraph({
      children: [
        new TextRun({
          text: '• ', // 简单的项目符号
          size: this.styles.normal.size
        }),
        ...textRuns
      ],
      indent: {
        left: 360 // 0.25 inch
      },
      spacing: {
        after: 60 // 3pt
      }
    });
  }

  /**
   * 创建代码块
   * @param {string} code - 代码内容
   * @returns {Paragraph} 代码段落
   */
  createCodeBlock(code) {
    return new Paragraph({
      children: [
        new TextRun({
          text: code,
          font: this.styles.code.font,
          size: this.styles.code.size,
          color: this.styles.code.color
        })
      ],
      indent: {
        left: 360 // 0.25 inch
      },
      spacing: {
        before: 120,
        after: 120
      },
      // 添加背景色效果（通过边框模拟）
      border: {
        top: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' },
        bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' },
        left: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' },
        right: { style: BorderStyle.SINGLE, size: 1, color: 'CCCCCC' }
      }
    });
  }

  /**
   * 创建行内代码
   * @param {string} code - 代码内容
   * @returns {TextRun} 行内代码文本运行
   */
  createInlineCode(code) {
    return new TextRun({
      text: code,
      font: this.styles.code.font,
      size: this.styles.code.size,
      color: this.styles.code.color,
      highlight: 'lightGray' // 添加背景高亮
    });
  }

  /**
   * 创建超链接
   * @param {string} text - 链接文本
   * @param {string} url - 链接 URL
   * @returns {ExternalHyperlink} 超链接
   */
  createHyperlink(text, url) {
    return new ExternalHyperlink({
      children: [
        new TextRun({
          text: text,
          style: 'Hyperlink',
          color: '0563C1',
          underline: {
            type: UnderlineType.SINGLE
          },
          size: this.styles.normal.size
        })
      ],
      link: url
    });
  }

  /**
   * 创建图片
   * @param {string} imagePath - 图片路径
   * @param {string} altText - 替代文本
   * @param {Object} options - 图片选项
   * @returns {Promise<ImageRun|TextRun>} 图片运行或替代文本
   */
  async createImage(imagePath, altText = '', options = {}) {
    try {
      // 验证图片文件
      const validation = this.validateImageFile(imagePath);
      if (!validation.valid) {
        return new TextRun({
          text: `[Image: ${altText || imagePath}] (${validation.error})`,
          italics: true,
          color: '999999'
        });
      }

      // 读取图片文件
      const imageBuffer = fs.readFileSync(imagePath);
      
      // 获取图片尺寸（简单实现）
      const dimensions = this.getImageDimensions(options);

      return new ImageRun({
        data: imageBuffer,
        transformation: {
          width: dimensions.width,
          height: dimensions.height
        }
      });
    } catch (error) {
      // 如果图片加载失败，返回替代文本
      return new TextRun({
        text: `[Image: ${altText || imagePath}] (Failed to load)`,
        italics: true,
        color: '999999'
      });
    }
  }

  /**
   * 验证图片文件
   * @param {string} imagePath - 图片路径
   * @returns {Object} 验证结果
   */
  validateImageFile(imagePath) {
    const errors = [];
    
    if (!imagePath) {
      errors.push('Image path is required');
    }

    if (!fs.existsSync(imagePath)) {
      errors.push('Image file does not exist');
    }

    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp'];
    const ext = path.extname(imagePath).toLowerCase();
    if (!allowedExtensions.includes(ext)) {
      errors.push(`Unsupported image format: ${ext}`);
    }

    // 检查文件大小（限制为 10MB）
    try {
      const stats = fs.statSync(imagePath);
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (stats.size > maxSize) {
        errors.push(`Image file too large: ${(stats.size / 1024 / 1024).toFixed(2)}MB (max: 10MB)`);
      }
    } catch (error) {
      errors.push('Cannot read image file stats');
    }

    return {
      valid: errors.length === 0,
      error: errors.join(', ')
    };
  }

  /**
   * 获取图片尺寸
   * @param {Object} options - 选项
   * @returns {Object} 尺寸信息
   */
  getImageDimensions(options = {}) {
    const defaultWidth = 400; // 默认宽度（像素）
    const defaultHeight = 300; // 默认高度（像素）

    return {
      width: options.width || defaultWidth,
      height: options.height || defaultHeight
    };
  }

  /**
   * 从 HTML 中提取图片信息
   * @param {string} imgTag - img 标签
   * @returns {Object|null} 图片信息
   */
  extractImageInfo(imgTag) {
    const srcMatch = imgTag.match(/src="([^"]*)"/);
    const altMatch = imgTag.match(/alt="([^"]*)"/);
    const titleMatch = imgTag.match(/title="([^"]*)"/);

    if (!srcMatch) {
      return null;
    }

    return {
      src: srcMatch[1],
      alt: altMatch ? altMatch[1] : '',
      title: titleMatch ? titleMatch[1] : ''
    };
  }

  /**
   * 处理图片路径，支持本地和网络图片
   * @param {string} imagePath - 图片路径
   * @param {string} baseDir - 基础目录
   * @returns {string} 处理后的路径
   */
  resolveImagePath(imagePath, baseDir = '') {
    // 如果是网络图片，返回原路径（暂不支持下载）
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
      return imagePath;
    }

    // 如果是绝对路径，直接返回
    if (path.isAbsolute(imagePath)) {
      return imagePath;
    }

    // 相对路径，结合基础目录
    return path.resolve(baseDir, imagePath);
  }

  /**
   * 创建表格
   * @param {Object} tableData - 表格数据
   * @returns {Table|Paragraph} Word 表格或空段落
   */
  createTable(tableData) {
    const rows = [];

    // 创建表头
    if (tableData.headers && tableData.headers.length > 0) {
      const headerCells = tableData.headers.map(header => 
        new TableCell({
          children: [new Paragraph({
            children: [new TextRun({
              text: header || '',
              bold: true,
              size: this.styles.normal.size
            })]
          })],
          shading: {
            fill: 'E6E6E6' // 浅灰色背景
          }
        })
      );
      rows.push(new TableRow({ children: headerCells }));
    }

    // 创建数据行
    if (tableData.rows && tableData.rows.length > 0) {
      tableData.rows.forEach(rowData => {
        const cells = rowData.map(cellData => 
          new TableCell({
            children: [new Paragraph({
              children: this.parseTextFormatting(cellData || '')
            })]
          })
        );
        rows.push(new TableRow({ children: cells }));
      });
    }

    // 如果没有行，返回一个空段落而不是空表格
    if (rows.length === 0) {
      return new Paragraph({
        children: [new TextRun({ text: '[Empty Table]' })]
      });
    }

    return new Table({
      rows: rows,
      width: {
        size: 100,
        type: WidthType.PERCENTAGE
      },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
        bottom: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
        left: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
        right: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
        insideVertical: { style: BorderStyle.SINGLE, size: 1, color: '000000' }
      }
    });
  }

  /**
   * 解析文本格式（粗体、斜体、行内代码、链接等）
   * @param {string} text - 原始文本
   * @returns {Array<TextRun|ExternalHyperlink>} TextRun 和链接数组
   */
  parseTextFormatting(text) {
    const elements = [];
    let currentIndex = 0;

    // 首先处理链接
    const linkRegex = /<a\s+href="([^"]*)"[^>]*>(.*?)<\/a>/g;
    let match;

    while ((match = linkRegex.exec(text)) !== null) {
      // 添加链接前的文本
      if (match.index > currentIndex) {
        const beforeText = text.substring(currentIndex, match.index);
        elements.push(...this.parseNonLinkFormatting(beforeText));
      }

      // 添加链接
      elements.push(this.createHyperlink(match[2], match[1]));

      currentIndex = match.index + match[0].length;
    }

    // 添加剩余的文本
    if (currentIndex < text.length) {
      const remainingText = text.substring(currentIndex);
      elements.push(...this.parseNonLinkFormatting(remainingText));
    }

    // 如果没有找到链接，处理其他格式
    if (elements.length === 0) {
      return this.parseNonLinkFormatting(text);
    }

    return elements;
  }

  /**
   * 解析非链接格式（粗体、斜体、行内代码等）
   * @param {string} text - 原始文本
   * @returns {Array<TextRun>} TextRun 数组
   */
  parseNonLinkFormatting(text) {
    const textRuns = [];
    let currentIndex = 0;

    // 处理粗体 <strong> 或 <b>
    const boldRegex = /<(strong|b)>(.*?)<\/(strong|b)>/g;
    let match;

    // 重置正则表达式
    boldRegex.lastIndex = 0;
    
    while ((match = boldRegex.exec(text)) !== null) {
      // 添加粗体前的普通文本
      if (match.index > currentIndex) {
        const normalText = text.substring(currentIndex, match.index);
        if (normalText) {
          textRuns.push(...this.createNormalTextRuns(normalText));
        }
      }

      // 添加粗体文本
      textRuns.push(new TextRun({
        text: match[2],
        bold: true,
        size: this.styles.normal.size
      }));

      currentIndex = match.index + match[0].length;
    }

    // 添加剩余的普通文本
    if (currentIndex < text.length) {
      const remainingText = text.substring(currentIndex);
      textRuns.push(...this.createNormalTextRuns(remainingText));
    }

    // 如果没有找到任何格式，返回普通文本
    if (textRuns.length === 0) {
      return this.createNormalTextRuns(text);
    }

    return textRuns;
  }

  /**
   * 创建普通文本运行
   * @param {string} text - 文本内容
   * @returns {Array<TextRun>} TextRun 数组
   */
  createNormalTextRuns(text) {
    const textRuns = [];
    let currentIndex = 0;

    // 处理行内代码
    const codeRegex = /<code>(.*?)<\/code>/g;
    let match;

    while ((match = codeRegex.exec(text)) !== null) {
      // 添加代码前的普通文本
      if (match.index > currentIndex) {
        const normalText = text.substring(currentIndex, match.index);
        textRuns.push(...this.parseItalicText(normalText));
      }

      // 添加行内代码
      textRuns.push(this.createInlineCode(match[1]));

      currentIndex = match.index + match[0].length;
    }

    // 添加剩余的普通文本
    if (currentIndex < text.length) {
      const remainingText = text.substring(currentIndex);
      textRuns.push(...this.parseItalicText(remainingText));
    }

    // 如果没有找到行内代码，处理斜体
    if (textRuns.length === 0) {
      return this.parseItalicText(text);
    }

    return textRuns;
  }

  /**
   * 解析斜体文本
   * @param {string} text - 文本内容
   * @returns {Array<TextRun>} TextRun 数组
   */
  parseItalicText(text) {
    const italicRegex = /<(em|i)>(.*?)<\/(em|i)>/g;
    const textRuns = [];
    let currentIndex = 0;

    let match;
    while ((match = italicRegex.exec(text)) !== null) {
      // 添加斜体前的普通文本
      if (match.index > currentIndex) {
        const normalText = text.substring(currentIndex, match.index);
        if (normalText) {
          const cleanText = this.stripHtmlTags(normalText);
          if (cleanText) {
            textRuns.push(new TextRun({
              text: cleanText,
              size: this.styles.normal.size
            }));
          }
        }
      }

      // 添加斜体文本
      textRuns.push(new TextRun({
        text: match[2],
        italics: true,
        size: this.styles.normal.size
      }));

      currentIndex = match.index + match[0].length;
    }

    // 添加剩余的普通文本
    if (currentIndex < text.length) {
      const remainingText = text.substring(currentIndex);
      const cleanText = this.stripHtmlTags(remainingText);
      if (cleanText) {
        textRuns.push(new TextRun({
          text: cleanText,
          size: this.styles.normal.size
        }));
      }
    }

    // 如果没有找到斜体，返回普通文本
    if (textRuns.length === 0) {
      const cleanText = this.stripHtmlTags(text);
      if (cleanText) {
        return [new TextRun({
          text: cleanText,
          size: this.styles.normal.size
        })];
      }
    }

    return textRuns;
  }

  /**
   * 移除 HTML 标签
   * @param {string} html - HTML 字符串
   * @returns {string} 纯文本
   */
  stripHtmlTags(html) {
    return html
      .replace(/<[^>]*>/g, '') // 移除所有 HTML 标签
      .replace(/&amp;/g, '&')  // 解码 HTML 实体
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  /**
   * 提取代码块内容
   * @param {string} line - HTML 行
   * @returns {string} 代码内容
   */
  extractCodeContent(line) {
    const match = line.match(/<pre><code.*?>(.*?)<\/code><\/pre>/);
    if (match) {
      return this.stripHtmlTags(match[1]);
    }
    
    const inlineMatch = line.match(/<pre><code.*?>(.*?)$/);
    if (inlineMatch) {
      return this.stripHtmlTags(inlineMatch[1]);
    }
    
    return null;
  }

  /**
   * 从 HTML 中提取表格数据
   * @param {string} html - 完整的 HTML 内容
   * @param {number} startIndex - 表格开始的行索引
   * @returns {Object|null} 表格数据
   */
  extractTableFromHtml(html, startIndex) {
    const lines = html.split('\n');
    const tableData = {
      headers: [],
      rows: []
    };

    let inTable = false;
    let inThead = false;
    let inTbody = false;
    let currentRow = [];

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();

      if (line.includes('<table>')) {
        inTable = true;
        continue;
      }

      if (line.includes('</table>')) {
        break;
      }

      if (!inTable) continue;

      if (line.includes('<thead>')) {
        inThead = true;
        continue;
      }

      if (line.includes('</thead>')) {
        inThead = false;
        continue;
      }

      if (line.includes('<tbody>')) {
        inTbody = true;
        continue;
      }

      if (line.includes('</tbody>')) {
        inTbody = false;
        continue;
      }

      if (line.includes('<tr>')) {
        currentRow = [];
        continue;
      }

      if (line.includes('</tr>')) {
        if (currentRow.length > 0) {
          if (inThead) {
            tableData.headers = [...currentRow];
          } else {
            tableData.rows.push([...currentRow]);
          }
        }
        currentRow = [];
        continue;
      }

      if (line.includes('<th>') || line.includes('<td>')) {
        const cellContent = this.stripHtmlTags(line);
        if (cellContent) {
          currentRow.push(cellContent);
        }
      }
    }

    // 如果没有明确的 thead/tbody，假设第一行是标题
    if (tableData.headers.length === 0 && tableData.rows.length > 0) {
      tableData.headers = tableData.rows.shift();
    }

    return tableData.headers.length > 0 || tableData.rows.length > 0 ? tableData : null;
  }

  /**
   * 设置自定义样式
   * @param {Object} customStyles - 自定义样式配置
   */
  setStyles(customStyles) {
    this.styles = { ...this.styles, ...customStyles };
  }

  /**
   * 获取当前样式配置
   * @returns {Object} 样式配置
   */
  getStyles() {
    return { ...this.styles };
  }

  /**
   * 验证解析后的 Markdown 数据
   * @param {Object} parsedMarkdown - 解析后的数据
   * @returns {Object} 验证结果
   */
  validateParsedMarkdown(parsedMarkdown) {
    const errors = [];
    const warnings = [];

    if (!parsedMarkdown) {
      errors.push('Parsed markdown data is required');
      return { valid: false, errors, warnings };
    }

    if (!parsedMarkdown.html) {
      errors.push('HTML content is required');
    }

    if (!parsedMarkdown.metadata) {
      warnings.push('Metadata is missing');
    }

    if (!parsedMarkdown.structure) {
      warnings.push('Structure information is missing');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }
}

module.exports = DocxGenerator;