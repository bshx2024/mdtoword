const DocxGenerator = require('../src/services/DocxGenerator');
const MarkdownProcessor = require('../src/services/MarkdownProcessor');

describe('DocxGenerator', () => {
  let generator;
  let processor;

  beforeEach(() => {
    generator = new DocxGenerator();
    processor = new MarkdownProcessor();
  });

  describe('Constructor and Initialization', () => {
    test('should initialize with default styles', () => {
      expect(generator.styles).toBeDefined();
      expect(generator.styles.heading1).toBeDefined();
      expect(generator.styles.normal).toBeDefined();
      expect(generator.styles.code).toBeDefined();
    });

    test('should have correct default style values', () => {
      expect(generator.styles.heading1.size).toBe(32);
      expect(generator.styles.heading1.bold).toBe(true);
      expect(generator.styles.normal.size).toBe(22);
      expect(generator.styles.code.font).toBe('Consolas');
    });
  });

  describe('Style Management', () => {
    test('should allow setting custom styles', () => {
      const customStyles = {
        heading1: { size: 36, bold: true, color: 'FF0000' },
        normal: { size: 24 }
      };

      generator.setStyles(customStyles);
      
      expect(generator.styles.heading1.size).toBe(36);
      expect(generator.styles.heading1.color).toBe('FF0000');
      expect(generator.styles.normal.size).toBe(24);
      // Should preserve other default styles
      expect(generator.styles.heading2).toBeDefined();
    });

    test('should return current styles', () => {
      const styles = generator.getStyles();
      
      expect(styles).toEqual(generator.styles);
      expect(styles).not.toBe(generator.styles); // Should be a copy
    });
  });

  describe('HTML Tag Stripping', () => {
    test('should remove HTML tags', () => {
      const html = '<p>This is <strong>bold</strong> text</p>';
      const result = generator.stripHtmlTags(html);
      
      expect(result).toBe('This is bold text');
    });

    test('should decode HTML entities', () => {
      const html = 'Code: &lt;div&gt; &amp; &quot;test&quot;';
      const result = generator.stripHtmlTags(html);
      
      expect(result).toBe('Code: <div> & "test"');
    });

    test('should handle empty and whitespace content', () => {
      expect(generator.stripHtmlTags('')).toBe('');
      expect(generator.stripHtmlTags('   ')).toBe('');
      expect(generator.stripHtmlTags('<p></p>')).toBe('');
    });
  });

  describe('Text Formatting Parsing', () => {
    test('should parse bold text', () => {
      const text = 'This is <strong>bold</strong> text';
      const textRuns = generator.parseTextFormatting(text);
      
      expect(textRuns).toHaveLength(3);
      expect(textRuns[0]).toBeInstanceOf(Object);
      expect(textRuns[1]).toBeInstanceOf(Object);
      expect(textRuns[2]).toBeInstanceOf(Object);
    });

    test('should parse italic text', () => {
      const text = 'This is <em>italic</em> text';
      const textRuns = generator.parseTextFormatting(text);
      
      expect(textRuns).toHaveLength(3);
      expect(textRuns[1]).toBeInstanceOf(Object);
    });

    test('should handle mixed formatting', () => {
      const text = '<strong>Bold</strong> and <em>italic</em> text';
      const textRuns = generator.parseTextFormatting(text);
      
      expect(textRuns.length).toBeGreaterThan(3);
      expect(textRuns).toBeInstanceOf(Array);
    });

    test('should handle text without formatting', () => {
      const text = 'Plain text without formatting';
      const textRuns = generator.parseTextFormatting(text);
      
      expect(textRuns).toHaveLength(1);
      expect(textRuns[0]).toBeInstanceOf(Object);
    });
  });

  describe('Document Element Creation', () => {
    test('should create heading paragraphs', () => {
      const heading = generator.createHeading('Test Heading', 1);
      
      expect(heading).toBeDefined();
      expect(heading).toBeInstanceOf(Object);
    });

    test('should create headings for all levels', () => {
      for (let level = 1; level <= 6; level++) {
        const heading = generator.createHeading(`Heading ${level}`, level);
        expect(heading).toBeDefined();
        expect(heading).toBeInstanceOf(Object);
      }
    });

    test('should create normal paragraphs', () => {
      const paragraph = generator.createParagraph('This is a test paragraph');
      
      expect(paragraph).toBeDefined();
      expect(paragraph).toBeInstanceOf(Object);
    });

    test('should create list items', () => {
      const listItem = generator.createListItem('List item text');
      
      expect(listItem).toBeDefined();
      expect(listItem).toBeInstanceOf(Object);
    });

    test('should create code blocks', () => {
      const codeBlock = generator.createCodeBlock('console.log("Hello");');
      
      expect(codeBlock).toBeDefined();
      expect(codeBlock).toBeInstanceOf(Object);
    });
  });

  describe('Code Content Extraction', () => {
    test('should extract single-line code content', () => {
      const line = '<pre><code>console.log("test");</code></pre>';
      const result = generator.extractCodeContent(line);
      
      expect(result).toBe('console.log("test");');
    });

    test('should extract multi-line code start', () => {
      const line = '<pre><code class="language-javascript">function test() {';
      const result = generator.extractCodeContent(line);
      
      expect(result).toBe('function test() {');
    });

    test('should return null for non-code content', () => {
      const line = '<p>This is not code</p>';
      const result = generator.extractCodeContent(line);
      
      expect(result).toBeNull();
    });
  });

  describe('HTML to Elements Parsing', () => {
    test('should parse simple HTML content', () => {
      const html = '<h1>Title</h1>\n<p>Paragraph text</p>';
      const elements = generator.parseHtmlToElements(html);
      
      expect(elements.length).toBeGreaterThan(0);
      expect(elements[0]).toBeInstanceOf(Object);
    });

    test('should handle empty HTML', () => {
      const html = '';
      const elements = generator.parseHtmlToElements(html);
      
      expect(elements).toHaveLength(0);
    });

    test('should parse headings correctly', () => {
      const html = '<h1>H1</h1>\n<h2>H2</h2>\n<h3>H3</h3>';
      const elements = generator.parseHtmlToElements(html);
      
      expect(elements).toHaveLength(3);
      expect(elements[0]).toBeInstanceOf(Object);
      expect(elements[1]).toBeInstanceOf(Object);
      expect(elements[2]).toBeInstanceOf(Object);
    });

    test('should parse paragraphs correctly', () => {
      const html = '<p>First paragraph</p>\n<p>Second paragraph</p>';
      const elements = generator.parseHtmlToElements(html);
      
      expect(elements).toHaveLength(2);
    });

    test('should parse code blocks correctly', () => {
      const html = '<pre><code>console.log("test");</code></pre>';
      const elements = generator.parseHtmlToElements(html);
      
      expect(elements).toHaveLength(1);
      expect(elements[0]).toBeInstanceOf(Object);
    });

    test('should parse lists correctly', () => {
      const html = '<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>';
      const elements = generator.parseHtmlToElements(html);
      
      expect(elements).toHaveLength(2);
      expect(elements[0]).toBeInstanceOf(Object);
    });
  });

  describe('Validation', () => {
    test('should validate correct parsed markdown', () => {
      const parsedMarkdown = {
        html: '<h1>Title</h1><p>Content</p>',
        metadata: { title: 'Test' },
        structure: { headings: [] }
      };

      const validation = generator.validateParsedMarkdown(parsedMarkdown);
      
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    test('should detect missing data', () => {
      const validation = generator.validateParsedMarkdown(null);
      
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Parsed markdown data is required');
    });

    test('should detect missing HTML', () => {
      const parsedMarkdown = { metadata: {}, structure: {} };
      const validation = generator.validateParsedMarkdown(parsedMarkdown);
      
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('HTML content is required');
    });

    test('should warn about missing optional data', () => {
      const parsedMarkdown = { html: '<p>Content</p>' };
      const validation = generator.validateParsedMarkdown(parsedMarkdown);
      
      expect(validation.valid).toBe(true);
      expect(validation.warnings).toContain('Metadata is missing');
      expect(validation.warnings).toContain('Structure information is missing');
    });
  });

  describe('Document Generation', () => {
    test('should generate document from simple markdown', async () => {
      const markdown = '# Test Title\n\nThis is a test paragraph.';
      const parsedMarkdown = processor.parse(markdown);
      
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with headings', async () => {
      const markdown = `# Main Title
## Subtitle
### Section
Content here.`;
      
      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with formatted text', async () => {
      const markdown = 'This is **bold** and *italic* text.';
      const parsedMarkdown = processor.parse(markdown);
      
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with lists', async () => {
      const markdown = `# Lists

## Unordered List
- Item 1
- Item 2
- Item 3

## Ordered List
1. First
2. Second
3. Third`;
      
      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with code blocks', async () => {
      const markdown = `# Code Example

\`\`\`javascript
function hello() {
    console.log("Hello, World!");
}
\`\`\`

Inline \`code\` example.`;
      
      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle empty content gracefully', async () => {
      const parsedMarkdown = {
        html: '',
        metadata: {},
        structure: {}
      };
      
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should throw error for invalid input', async () => {
      await expect(generator.generate(null)).rejects.toThrow('Invalid parsed markdown data');
      await expect(generator.generate(undefined)).rejects.toThrow('Invalid parsed markdown data');
    });
  });

  describe('Integration with MarkdownProcessor', () => {
    test('should work with complex markdown document', async () => {
      const markdown = `# Complex Document

This document contains **all** supported *elements*.

## Lists

### Unordered List
- Item 1
- Item 2

### Ordered List
1. First
2. Second

## Code Examples

Inline \`code\` example.

\`\`\`javascript
function hello() {
    console.log("Hello, World!");
}
\`\`\`

## Formatting

This text has **bold**, *italic*, and \`inline code\`.

## End

That's all folks!`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(1000); // Should be a substantial document
    });

    test('should preserve document structure', async () => {
      const markdown = `# Title
## Section 1
Content 1
## Section 2
Content 2`;

      const parsedMarkdown = processor.parse(markdown);
      const elements = generator.parseHtmlToElements(parsedMarkdown.html);
      
      // Should have title, two section headings, and two content paragraphs
      expect(elements.length).toBeGreaterThanOrEqual(5);
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed HTML gracefully', () => {
      const malformedHtml = '<h1>Unclosed heading<p>Paragraph</h2>';
      const elements = generator.parseHtmlToElements(malformedHtml);
      
      // Should not throw and should return some elements
      expect(elements).toBeDefined();
      expect(Array.isArray(elements)).toBe(true);
    });

    test('should handle special characters in content', async () => {
      const markdown = 'Special chars: @#$%^&*()[]{}|\\';
      const parsedMarkdown = processor.parse(markdown);
      
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle very long content', async () => {
      const longContent = 'A'.repeat(10000);
      const markdown = `# Long Document\n\n${longContent}`;
      const parsedMarkdown = processor.parse(markdown);
      
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });
});