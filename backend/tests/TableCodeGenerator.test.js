const DocxGenerator = require('../src/services/DocxGenerator');
const MarkdownProcessor = require('../src/services/MarkdownProcessor');

describe('DocxGenerator - Tables and Code Blocks', () => {
  let generator;
  let processor;

  beforeEach(() => {
    generator = new DocxGenerator();
    processor = new MarkdownProcessor();
  });

  describe('Table Creation', () => {
    test('should create table with headers and rows', () => {
      const tableData = {
        headers: ['Name', 'Age', 'City'],
        rows: [
          ['John', '25', 'NYC'],
          ['Jane', '30', 'LA']
        ]
      };

      const table = generator.createTable(tableData);
      
      expect(table).toBeDefined();
      expect(table).toBeInstanceOf(Object);
    });

    test('should create table with only headers', () => {
      const tableData = {
        headers: ['Column 1', 'Column 2'],
        rows: []
      };

      const table = generator.createTable(tableData);
      
      expect(table).toBeDefined();
      expect(table).toBeInstanceOf(Object);
    });

    test('should create table with only rows (no headers)', () => {
      const tableData = {
        headers: [],
        rows: [
          ['Data 1', 'Data 2'],
          ['Data 3', 'Data 4']
        ]
      };

      const table = generator.createTable(tableData);
      
      expect(table).toBeDefined();
      expect(table).toBeInstanceOf(Object);
    });

    test('should handle empty table data', () => {
      const tableData = {
        headers: [],
        rows: []
      };

      const table = generator.createTable(tableData);
      
      expect(table).toBeDefined();
      expect(table).toBeInstanceOf(Object);
    });
  });

  describe('Table HTML Extraction', () => {
    test('should extract simple table from HTML', () => {
      const html = `<table>
<thead>
<tr>
<th>Name</th>
<th>Age</th>
</tr>
</thead>
<tbody>
<tr>
<td>John</td>
<td>25</td>
</tr>
<tr>
<td>Jane</td>
<td>30</td>
</tr>
</tbody>
</table>`;

      const tableData = generator.extractTableFromHtml(html, 0);
      
      expect(tableData).toBeDefined();
      expect(tableData.headers).toEqual(['Name', 'Age']);
      expect(tableData.rows).toHaveLength(2);
      expect(tableData.rows[0]).toEqual(['John', '25']);
      expect(tableData.rows[1]).toEqual(['Jane', '30']);
    });

    test('should extract table without explicit thead/tbody', () => {
      const html = `<table>
<tr>
<th>Header 1</th>
<th>Header 2</th>
</tr>
<tr>
<td>Data 1</td>
<td>Data 2</td>
</tr>
</table>`;

      const tableData = generator.extractTableFromHtml(html, 0);
      
      expect(tableData).toBeDefined();
      expect(tableData.headers).toEqual(['Header 1', 'Header 2']);
      expect(tableData.rows).toHaveLength(1);
      expect(tableData.rows[0]).toEqual(['Data 1', 'Data 2']);
    });

    test('should handle table with mixed th/td in first row', () => {
      const html = `<table>
<tr>
<td>Col1</td>
<td>Col2</td>
</tr>
<tr>
<td>Data1</td>
<td>Data2</td>
</tr>
</table>`;

      const tableData = generator.extractTableFromHtml(html, 0);
      
      expect(tableData).toBeDefined();
      expect(tableData.headers).toEqual(['Col1', 'Col2']);
      expect(tableData.rows).toHaveLength(1);
    });

    test('should return null for invalid table HTML', () => {
      const html = '<p>Not a table</p>';
      const tableData = generator.extractTableFromHtml(html, 0);
      
      expect(tableData).toBeNull();
    });

    test('should handle empty table', () => {
      const html = '<table></table>';
      const tableData = generator.extractTableFromHtml(html, 0);
      
      expect(tableData).toBeNull();
    });
  });

  describe('Code Block Creation', () => {
    test('should create code block paragraph', () => {
      const code = 'console.log("Hello, World!");';
      const codeBlock = generator.createCodeBlock(code);
      
      expect(codeBlock).toBeDefined();
      expect(codeBlock).toBeInstanceOf(Object);
    });

    test('should create code block with multiple lines', () => {
      const code = `function test() {
    return true;
}`;
      const codeBlock = generator.createCodeBlock(code);
      
      expect(codeBlock).toBeDefined();
      expect(codeBlock).toBeInstanceOf(Object);
    });

    test('should handle empty code block', () => {
      const codeBlock = generator.createCodeBlock('');
      
      expect(codeBlock).toBeDefined();
      expect(codeBlock).toBeInstanceOf(Object);
    });
  });

  describe('Inline Code Creation', () => {
    test('should create inline code text run', () => {
      const inlineCode = generator.createInlineCode('console.log()');
      
      expect(inlineCode).toBeDefined();
      expect(inlineCode).toBeInstanceOf(Object);
    });

    test('should handle empty inline code', () => {
      const inlineCode = generator.createInlineCode('');
      
      expect(inlineCode).toBeDefined();
      expect(inlineCode).toBeInstanceOf(Object);
    });
  });

  describe('Text Formatting with Inline Code', () => {
    test('should parse text with inline code', () => {
      const text = 'Use <code>console.log()</code> to debug.';
      const textRuns = generator.parseTextFormatting(text);
      
      expect(textRuns.length).toBeGreaterThan(1);
      expect(textRuns).toBeInstanceOf(Array);
    });

    test('should parse text with multiple inline codes', () => {
      const text = 'Use <code>console.log()</code> and <code>console.error()</code> for debugging.';
      const textRuns = generator.parseTextFormatting(text);
      
      expect(textRuns.length).toBeGreaterThan(3);
      expect(textRuns).toBeInstanceOf(Array);
    });

    test('should handle mixed formatting with inline code', () => {
      const text = 'This is <strong>bold</strong> and <code>code</code> and <em>italic</em>.';
      const textRuns = generator.parseTextFormatting(text);
      
      expect(textRuns.length).toBeGreaterThan(5);
      expect(textRuns).toBeInstanceOf(Array);
    });
  });

  describe('Integration with MarkdownProcessor - Tables', () => {
    test('should generate document with simple table', async () => {
      const markdown = `# Table Example

| Name | Age | City |
|------|-----|------|
| John | 25  | NYC  |
| Jane | 30  | LA   |`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with complex table', async () => {
      const markdown = `# Complex Table

| Feature | Status | Priority | Notes |
|---------|--------|----------|-------|
| **Authentication** | ✅ Complete | High | *Working well* |
| **Database** | 🔄 In Progress | High | Need optimization |
| **UI** | ❌ Not Started | Medium | Design ready |`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle table with different column counts', async () => {
      const markdown = `# Irregular Table

| Col1 | Col2 | Col3 |
|------|------|------|
| A | B | C |
| D | E |
| F |`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });

  describe('Integration with MarkdownProcessor - Code Blocks', () => {
    test('should generate document with fenced code block', async () => {
      const markdown = `# Code Example

\`\`\`javascript
function hello(name) {
    console.log(\`Hello, \${name}!\`);
}

hello("World");
\`\`\``;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with multiple code blocks', async () => {
      const markdown = `# Multiple Code Examples

JavaScript:
\`\`\`javascript
const greeting = "Hello, World!";
console.log(greeting);
\`\`\`

Python:
\`\`\`python
greeting = "Hello, World!"
print(greeting)
\`\`\`

HTML:
\`\`\`html
<h1>Hello, World!</h1>
\`\`\``;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with inline code', async () => {
      const markdown = `# Inline Code Example

Use the \`console.log()\` function to output messages.
You can also use \`console.error()\` for errors and \`console.warn()\` for warnings.

Here's how to use it: \`console.log("Hello, World!");\``;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with mixed code formats', async () => {
      const markdown = `# Mixed Code Formats

Inline code: \`const x = 5;\`

Block code:
\`\`\`javascript
function calculate(a, b) {
    return a + b;
}
\`\`\`

More inline: Use \`calculate(2, 3)\` to get the result.`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });

  describe('Complex Document with Tables and Code', () => {
    test('should generate document with both tables and code blocks', async () => {
      const markdown = `# API Documentation

## Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | \`/api/users\` | Get all users |
| POST | \`/api/users\` | Create user |
| PUT | \`/api/users/:id\` | Update user |

## Example Usage

\`\`\`javascript
// Get all users
fetch('/api/users')
  .then(response => response.json())
  .then(users => console.log(users));

// Create a new user
fetch('/api/users', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'John Doe',
    email: 'john@example.com'
  })
});
\`\`\`

## Response Format

| Field | Type | Description |
|-------|------|-------------|
| \`id\` | number | User ID |
| \`name\` | string | User name |
| \`email\` | string | User email |`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(2000); // Should be a substantial document
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed table HTML', () => {
      const html = '<table><tr><td>Unclosed cell';
      const tableData = generator.extractTableFromHtml(html, 0);
      
      // Should not throw and should handle gracefully
      expect(tableData).toBeDefined();
    });

    test('should handle special characters in table cells', async () => {
      const markdown = `| Special | Characters |
|---------|------------|
| @#$%^&* | <>&"' |
| \`code\` | **bold** |`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle very long code blocks', async () => {
      const longCode = 'console.log("line");'.repeat(100);
      const markdown = `# Long Code

\`\`\`javascript
${longCode}
\`\`\``;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle empty table cells', async () => {
      const markdown = `| Col1 | Col2 | Col3 |
|------|------|------|
| A |  | C |
|  | B |  |`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });
});