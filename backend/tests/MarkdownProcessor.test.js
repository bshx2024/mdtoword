const MarkdownProcessor = require('../src/services/MarkdownProcessor');

describe('MarkdownProcessor', () => {
  let processor;

  beforeEach(() => {
    processor = new MarkdownProcessor();
  });

  describe('Constructor and Initialization', () => {
    test('should initialize with correct plugins', () => {
      expect(processor.md).toBeDefined();
      expect(processor.parseContext).toBeDefined();
    });

    test('should have markdown-it configured with correct options', () => {
      expect(processor.md.options.html).toBe(true);
      expect(processor.md.options.linkify).toBe(true);
      expect(processor.md.options.typographer).toBe(true);
    });
  });

  describe('Basic Parsing', () => {
    test('should parse simple text', () => {
      const content = 'Hello world!';
      const result = processor.parse(content);
      
      expect(result.html).toContain('<p>Hello world!</p>');
      expect(result.originalContent).toBe(content);
      expect(result.metadata).toBeDefined();
    });

    test('should throw error for invalid input', () => {
      expect(() => processor.parse(null)).toThrow('Content must be a non-empty string');
      expect(() => processor.parse('')).toThrow('Content must be a non-empty string');
      expect(() => processor.parse(123)).toThrow('Content must be a non-empty string');
    });
  });

  describe('Heading Parsing', () => {
    test('should parse all heading levels', () => {
      const content = `# Heading 1
## Heading 2
### Heading 3
#### Heading 4
##### Heading 5
###### Heading 6`;

      const result = processor.parse(content);
      
      expect(result.structure.headings).toHaveLength(6);
      expect(result.structure.headings[0]).toEqual({
        level: 1,
        content: 'Heading 1',
        tag: 'h1'
      });
      expect(result.structure.headings[5]).toEqual({
        level: 6,
        content: 'Heading 6',
        tag: 'h6'
      });
    });

    test('should extract document title from first H1', () => {
      const content = `# My Document Title
## Subtitle
Some content here.`;

      const result = processor.parse(content);
      
      expect(result.metadata.title).toBe('My Document Title');
    });

    test('should handle document without H1', () => {
      const content = `## Subtitle
Some content here.`;

      const result = processor.parse(content);
      
      expect(result.metadata.title).toBe('Untitled Document');
    });
  });

  describe('Text Formatting', () => {
    test('should parse bold and italic text', () => {
      const content = 'This is **bold** and *italic* text.';
      const result = processor.parse(content);
      
      expect(result.html).toContain('<strong>bold</strong>');
      expect(result.html).toContain('<em>italic</em>');
    });

    test('should parse strikethrough text', () => {
      const content = 'This is ~~strikethrough~~ text.';
      const result = processor.parse(content);
      
      expect(result.html).toContain('<s>strikethrough</s>');
    });

    test('should parse inline code', () => {
      const content = 'Use `console.log()` to debug.';
      const result = processor.parse(content);
      
      expect(result.html).toContain('<code>console.log()</code>');
    });
  });

  describe('List Parsing', () => {
    test('should parse unordered lists', () => {
      const content = `- Item 1
- Item 2
- Item 3`;

      const result = processor.parse(content);
      
      expect(result.structure.lists).toHaveLength(1);
      expect(result.structure.lists[0].type).toBe('unordered');
      expect(result.structure.lists[0].items).toHaveLength(3);
      expect(result.structure.lists[0].items[0].content).toBe('Item 1');
    });

    test('should parse ordered lists', () => {
      const content = `1. First item
2. Second item
3. Third item`;

      const result = processor.parse(content);
      
      expect(result.structure.lists).toHaveLength(1);
      expect(result.structure.lists[0].type).toBe('ordered');
      expect(result.structure.lists[0].items).toHaveLength(3);
      expect(result.structure.lists[0].items[0]).toEqual({
        number: 1,
        content: 'First item'
      });
    });

    test('should parse task lists', () => {
      const content = `- [x] Completed task
- [ ] Incomplete task
- [x] Another completed task`;

      const result = processor.parse(content);
      
      expect(result.structure.lists).toHaveLength(1);
      expect(result.structure.lists[0].type).toBe('task');
      expect(result.structure.lists[0].items).toHaveLength(3);
      expect(result.structure.lists[0].items[0]).toEqual({
        checked: true,
        content: 'Completed task'
      });
      expect(result.structure.lists[0].items[1]).toEqual({
        checked: false,
        content: 'Incomplete task'
      });
    });

    test('should handle mixed list types', () => {
      const content = `- Unordered item

1. Ordered item
2. Another ordered item

- [ ] Task item`;

      const result = processor.parse(content);
      
      expect(result.structure.lists).toHaveLength(3);
      expect(result.structure.lists[0].type).toBe('unordered');
      expect(result.structure.lists[1].type).toBe('ordered');
      expect(result.structure.lists[2].type).toBe('task');
    });
  });

  describe('Table Parsing', () => {
    test('should parse simple table', () => {
      const content = `| Header 1 | Header 2 |
|----------|----------|
| Cell 1   | Cell 2   |
| Cell 3   | Cell 4   |`;

      const result = processor.parse(content);
      
      expect(result.structure.tables).toHaveLength(1);
      expect(result.structure.tables[0].headers).toEqual(['Header 1', 'Header 2']);
      expect(result.structure.tables[0].rows).toHaveLength(2);
      expect(result.structure.tables[0].rows[0]).toEqual(['Cell 1', 'Cell 2']);
    });

    test('should handle table with different cell content', () => {
      const content = `| Name | Age | City |
|------|-----|------|
| John | 25  | NYC  |
| Jane | 30  | LA   |`;

      const result = processor.parse(content);
      
      expect(result.structure.tables[0].headers).toEqual(['Name', 'Age', 'City']);
      expect(result.structure.tables[0].rows[0]).toEqual(['John', '25', 'NYC']);
      expect(result.structure.tables[0].rows[1]).toEqual(['Jane', '30', 'LA']);
    });
  });

  describe('Code Block Parsing', () => {
    test('should parse fenced code blocks', () => {
      const content = '```javascript\nconsole.log("Hello");\n```';
      const result = processor.parse(content);
      
      expect(result.structure.codeBlocks).toHaveLength(1);
      expect(result.structure.codeBlocks[0]).toEqual({
        content: 'console.log("Hello");\n',
        language: 'javascript',
        type: 'fence'
      });
    });

    test('should parse code blocks without language', () => {
      const content = '```\nsome code\n```';
      const result = processor.parse(content);
      
      expect(result.structure.codeBlocks[0]).toEqual({
        content: 'some code\n',
        language: null,
        type: 'fence'
      });
    });

    test('should parse indented code blocks', () => {
      const content = '    function test() {\n        return true;\n    }';
      const result = processor.parse(content);
      
      expect(result.structure.codeBlocks).toHaveLength(1);
      expect(result.structure.codeBlocks[0].type).toBe('code_block');
    });
  });

  describe('Link Parsing', () => {
    test('should parse inline links', () => {
      const content = 'Visit [Google](https://google.com) for search.';
      const result = processor.parse(content);
      
      expect(result.structure.links).toHaveLength(1);
      expect(result.structure.links[0]).toEqual({
        text: 'Google',
        url: 'https://google.com',
        type: 'inline'
      });
    });

    test('should parse reference links', () => {
      const content = `Visit [Google][1] for search.

[1]: https://google.com`;
      const result = processor.parse(content);
      
      expect(result.structure.links).toHaveLength(1);
      expect(result.structure.links[0]).toEqual({
        text: 'Google',
        ref: '1',
        type: 'reference'
      });
    });

    test('should parse multiple links', () => {
      const content = 'Visit [Google](https://google.com) and [GitHub](https://github.com).';
      const result = processor.parse(content);
      
      expect(result.structure.links).toHaveLength(2);
      expect(result.structure.links[1]).toEqual({
        text: 'GitHub',
        url: 'https://github.com',
        type: 'inline'
      });
    });
  });

  describe('Image Parsing', () => {
    test('should parse images', () => {
      const content = '![Alt text](image.jpg "Title")';
      const result = processor.parse(content);
      
      expect(result.structure.images).toHaveLength(1);
      expect(result.structure.images[0]).toEqual({
        src: 'image.jpg',
        alt: 'Alt text',
        title: 'Title'
      });
    });

    test('should parse images without title', () => {
      const content = '![Alt text](image.jpg)';
      const result = processor.parse(content);
      
      expect(result.structure.images[0]).toEqual({
        src: 'image.jpg',
        alt: 'Alt text',
        title: null
      });
    });

    test('should parse multiple images', () => {
      const content = `![Image 1](img1.jpg)
![Image 2](img2.png "Second image")`;
      const result = processor.parse(content);
      
      expect(result.structure.images).toHaveLength(2);
    });
  });

  describe('Metadata Generation', () => {
    test('should generate correct metadata', () => {
      const content = `# Test Document
This is a test document with **bold** text.

## Section 1
- Item 1
- Item 2

![Image](test.jpg)

\`\`\`javascript
console.log('test');
\`\`\``;

      const result = processor.parse(content);
      
      expect(result.metadata.title).toBe('Test Document');
      expect(result.metadata.headingCount).toBe(2);
      expect(result.metadata.imageCount).toBe(1);
      expect(result.metadata.codeBlockCount).toBe(1);
      expect(result.metadata.wordCount).toBeGreaterThan(0);
      expect(result.metadata.lineCount).toBeGreaterThan(0);
      expect(result.metadata.characterCount).toBe(content.length);
      expect(result.metadata.estimatedReadingTime).toBeGreaterThan(0);
    });
  });

  describe('Outline Generation', () => {
    test('should generate document outline', () => {
      const content = `# Main Title
## Section 1
### Subsection 1.1
## Section 2`;

      const result = processor.parse(content);
      const outline = processor.getOutline();
      
      expect(outline).toHaveLength(4);
      expect(outline[0]).toEqual({
        level: 1,
        content: 'Main Title',
        tag: 'h1'
      });
      expect(outline[2]).toEqual({
        level: 3,
        content: 'Subsection 1.1',
        tag: 'h3'
      });
    });
  });

  describe('Content Validation', () => {
    test('should validate valid content', () => {
      const content = '# Valid Document\nThis is valid content.';
      const validation = processor.validate(content);
      
      expect(validation.valid).toBe(true);
      expect(validation.issues).toHaveLength(0);
    });

    test('should detect empty content', () => {
      const validation = processor.validate('');
      
      expect(validation.valid).toBe(false);
      expect(validation.issues).toContain('Content is empty');
    });

    test('should detect warnings for deep headings', () => {
      const content = '####### Too deep heading';
      const validation = processor.validate(content);
      
      expect(validation.valid).toBe(true);
      expect(validation.warnings).toContain('Line 1: Heading level too deep (max 6)');
    });

    test('should detect malformed links', () => {
      const content = 'This is a [malformed link](';
      const validation = processor.validate(content);
      
      expect(validation.warnings.some(w => w.includes('Malformed link syntax'))).toBe(true);
    });

    test('should detect malformed images', () => {
      const content = 'This is a ![malformed image](';
      const validation = processor.validate(content);
      
      expect(validation.warnings.some(w => w.includes('Malformed image syntax'))).toBe(true);
    });
  });

  describe('Complex Document Parsing', () => {
    test('should parse complex document with all elements', () => {
      const content = `# Complex Document

This document contains **all** supported *elements*.

## Lists

### Unordered List
- Item 1
- Item 2
  - Nested item

### Ordered List
1. First
2. Second
3. Third

### Task List
- [x] Completed
- [ ] Pending

## Code Examples

Inline \`code\` example.

\`\`\`javascript
function hello() {
    console.log("Hello, World!");
}
\`\`\`

## Table

| Name | Age | City |
|------|-----|------|
| John | 25  | NYC  |
| Jane | 30  | LA   |

## Links and Images

Visit [Google](https://google.com) for more info.

![Sample Image](sample.jpg "A sample image")

## Blockquote

> This is a blockquote
> with multiple lines.`;

      const result = processor.parse(content);
      
      // Verify all elements are parsed
      expect(result.structure.headings.length).toBeGreaterThan(0);
      expect(result.structure.lists.length).toBeGreaterThan(0);
      expect(result.structure.codeBlocks.length).toBeGreaterThan(0);
      expect(result.structure.tables.length).toBeGreaterThan(0);
      expect(result.structure.links.length).toBeGreaterThan(0);
      expect(result.structure.images.length).toBeGreaterThan(0);
      
      // Verify metadata
      expect(result.metadata.title).toBe('Complex Document');
      expect(result.metadata.headingCount).toBeGreaterThan(3);
      expect(result.metadata.wordCount).toBeGreaterThan(50);
    });
  });

  describe('Edge Cases', () => {
    test('should handle empty headings', () => {
      const content = '#\n## \n### Valid Heading';
      const result = processor.parse(content);
      
      expect(result.structure.headings).toHaveLength(3);
      expect(result.structure.headings[2].content).toBe('Valid Heading');
    });

    test('should handle special characters in content', () => {
      const content = 'Content with special chars: @#$%^&*()';
      const result = processor.parse(content);
      
      expect(result.html).toContain('special chars: @#$%^&amp;*()');
    });

    test('should handle very long content', () => {
      const longContent = 'A'.repeat(10000);
      const result = processor.parse(longContent);
      
      expect(result.metadata.characterCount).toBe(10000);
      expect(result.metadata.wordCount).toBe(1);
    });

    test('should handle content with only whitespace', () => {
      const content = '   \n\n   \t\t   \n';
      expect(() => processor.parse(content)).toThrow('Content must be a non-empty string');
    });
  });
});