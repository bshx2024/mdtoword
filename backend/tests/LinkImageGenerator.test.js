const DocxGenerator = require('../src/services/DocxGenerator');
const MarkdownProcessor = require('../src/services/MarkdownProcessor');
const fs = require('fs');
const path = require('path');

describe('DocxGenerator - Links and Images', () => {
  let generator;
  let processor;

  beforeEach(() => {
    generator = new DocxGenerator();
    processor = new MarkdownProcessor();
  });

  describe('Hyperlink Creation', () => {
    test('should create hyperlink', () => {
      const hyperlink = generator.createHyperlink('Google', 'https://google.com');
      
      expect(hyperlink).toBeDefined();
      expect(hyperlink).toBeInstanceOf(Object);
    });

    test('should handle empty link text', () => {
      const hyperlink = generator.createHyperlink('', 'https://example.com');
      
      expect(hyperlink).toBeDefined();
      expect(hyperlink).toBeInstanceOf(Object);
    });

    test('should handle special characters in URL', () => {
      const hyperlink = generator.createHyperlink('Search', 'https://google.com/search?q=test&lang=en');
      
      expect(hyperlink).toBeDefined();
      expect(hyperlink).toBeInstanceOf(Object);
    });
  });

  describe('Text Formatting with Links', () => {
    test('should parse text with hyperlinks', () => {
      const text = 'Visit <a href="https://google.com">Google</a> for search.';
      const elements = generator.parseTextFormatting(text);
      
      expect(elements.length).toBeGreaterThan(1);
      expect(elements).toBeInstanceOf(Array);
    });

    test('should parse text with multiple links', () => {
      const text = 'Visit <a href="https://google.com">Google</a> and <a href="https://github.com">GitHub</a>.';
      const elements = generator.parseTextFormatting(text);
      
      expect(elements.length).toBeGreaterThan(3);
      expect(elements).toBeInstanceOf(Array);
    });

    test('should handle mixed formatting with links', () => {
      const text = 'This is <strong>bold</strong> and <a href="https://example.com">link</a> and <em>italic</em>.';
      const elements = generator.parseTextFormatting(text);
      
      expect(elements.length).toBeGreaterThan(5);
      expect(elements).toBeInstanceOf(Array);
    });

    test('should handle links with formatted text inside', () => {
      const text = 'Visit <a href="https://example.com"><strong>Example Site</strong></a> now.';
      const elements = generator.parseTextFormatting(text);
      
      expect(elements.length).toBeGreaterThan(1);
      expect(elements).toBeInstanceOf(Array);
    });
  });

  describe('Image Information Extraction', () => {
    test('should extract image info from img tag', () => {
      const imgTag = '<img src="image.jpg" alt="Test Image" title="A test image">';
      const imageInfo = generator.extractImageInfo(imgTag);
      
      expect(imageInfo).toEqual({
        src: 'image.jpg',
        alt: 'Test Image',
        title: 'A test image'
      });
    });

    test('should extract image info with only src', () => {
      const imgTag = '<img src="photo.png">';
      const imageInfo = generator.extractImageInfo(imgTag);
      
      expect(imageInfo).toEqual({
        src: 'photo.png',
        alt: '',
        title: ''
      });
    });

    test('should handle malformed img tag', () => {
      const imgTag = '<img alt="No src">';
      const imageInfo = generator.extractImageInfo(imgTag);
      
      expect(imageInfo).toBeNull();
    });

    test('should handle img tag with additional attributes', () => {
      const imgTag = '<img src="image.jpg" alt="Test" width="100" height="200" class="responsive">';
      const imageInfo = generator.extractImageInfo(imgTag);
      
      expect(imageInfo.src).toBe('image.jpg');
      expect(imageInfo.alt).toBe('Test');
    });
  });

  describe('Image Path Resolution', () => {
    test('should resolve relative paths', () => {
      const resolved = generator.resolveImagePath('images/photo.jpg', '/base/dir');
      
      expect(resolved).toContain('photo.jpg');
      expect(path.isAbsolute(resolved)).toBe(true);
    });

    test('should handle absolute paths', () => {
      const absolutePath = '/absolute/path/image.png';
      const resolved = generator.resolveImagePath(absolutePath);
      
      expect(resolved).toBe(absolutePath);
    });

    test('should handle HTTP URLs', () => {
      const url = 'https://example.com/image.jpg';
      const resolved = generator.resolveImagePath(url);
      
      expect(resolved).toBe(url);
    });

    test('should handle HTTPS URLs', () => {
      const url = 'https://example.com/image.jpg';
      const resolved = generator.resolveImagePath(url);
      
      expect(resolved).toBe(url);
    });
  });

  describe('Image Validation', () => {
    test('should validate missing path', () => {
      const validation = generator.validateImageFile('');
      
      expect(validation.valid).toBe(false);
      expect(validation.error).toContain('Image path is required');
    });

    test('should validate non-existent file', () => {
      const validation = generator.validateImageFile('/non/existent/file.jpg');
      
      expect(validation.valid).toBe(false);
      expect(validation.error).toContain('does not exist');
    });

    test('should validate unsupported format', () => {
      // Create a temporary file with unsupported extension
      const tempFile = path.join(__dirname, 'temp.txt');
      fs.writeFileSync(tempFile, 'test');
      
      const validation = generator.validateImageFile(tempFile);
      
      expect(validation.valid).toBe(false);
      expect(validation.error).toContain('Unsupported image format');
      
      // Clean up
      fs.unlinkSync(tempFile);
    });

    test('should validate supported formats', () => {
      const supportedFormats = ['.jpg', '.jpeg', '.png', '.gif', '.bmp'];
      
      supportedFormats.forEach(ext => {
        const tempFile = path.join(__dirname, `temp${ext}`);
        fs.writeFileSync(tempFile, 'fake image data');
        
        const validation = generator.validateImageFile(tempFile);
        
        // Should not fail on format (but will fail on file size/content)
        expect(validation.error).not.toContain('Unsupported image format');
        
        // Clean up
        fs.unlinkSync(tempFile);
      });
    });
  });

  describe('Image Dimensions', () => {
    test('should return default dimensions', () => {
      const dimensions = generator.getImageDimensions();
      
      expect(dimensions.width).toBe(400);
      expect(dimensions.height).toBe(300);
    });

    test('should use custom dimensions', () => {
      const dimensions = generator.getImageDimensions({ width: 800, height: 600 });
      
      expect(dimensions.width).toBe(800);
      expect(dimensions.height).toBe(600);
    });

    test('should use partial custom dimensions', () => {
      const dimensions = generator.getImageDimensions({ width: 500 });
      
      expect(dimensions.width).toBe(500);
      expect(dimensions.height).toBe(300); // default
    });
  });

  describe('Integration with MarkdownProcessor - Links', () => {
    test('should generate document with inline links', async () => {
      const markdown = `# Links Example

Visit [Google](https://google.com) for search.
You can also check [GitHub](https://github.com) for code.

Here's a link to [Example Site](https://example.com) with more info.`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should generate document with reference links', async () => {
      const markdown = `# Reference Links

Visit [Google][1] for search.
Check out [GitHub][2] for code repositories.

[1]: https://google.com
[2]: https://github.com`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle links with special characters', async () => {
      const markdown = `# Special Links

Search for [Node.js tutorials](https://google.com/search?q=nodejs+tutorial&lang=en).
Visit [Stack Overflow](https://stackoverflow.com/questions/tagged/javascript) for help.`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });

  describe('Integration with MarkdownProcessor - Images', () => {
    test('should generate document with image placeholders', async () => {
      const markdown = `# Images Example

Here's an image:
![Alt text](image.jpg "Image title")

And another one:
![Another image](photo.png)`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle images with various formats', async () => {
      const markdown = `# Various Image Formats

JPEG: ![JPEG Image](photo.jpg)
PNG: ![PNG Image](graphic.png)
GIF: ![GIF Animation](animation.gif)`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle images with long alt text', async () => {
      const markdown = `# Long Alt Text

![This is a very long alt text that describes the image in great detail and provides comprehensive information about what the image contains](image.jpg)`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });

  describe('Complex Document with Links and Images', () => {
    test('should generate document with mixed content', async () => {
      const markdown = `# Mixed Content Example

## Introduction

This document contains both [links](https://example.com) and images.

![Sample Image](sample.jpg "A sample image")

## Links Section

- [Google](https://google.com) - Search engine
- [GitHub](https://github.com) - Code repository
- [Stack Overflow](https://stackoverflow.com) - Q&A site

## Images Section

Here are some images:

![Image 1](image1.jpg "First image")
![Image 2](image2.png "Second image")

## Mixed Paragraph

Visit [our website](https://example.com) to see more ![icon](icon.png) examples.`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(2000); // Should be a substantial document
    });

    test('should handle links in table cells', async () => {
      const markdown = `# Links in Tables

| Site | URL | Description |
|------|-----|-------------|
| Google | [google.com](https://google.com) | Search engine |
| GitHub | [github.com](https://github.com) | Code hosting |
| MDN | [developer.mozilla.org](https://developer.mozilla.org) | Web docs |`;

      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed link HTML', () => {
      const text = 'Visit <a href="https://example.com">Unclosed link';
      const elements = generator.parseTextFormatting(text);
      
      // Should not throw and should handle gracefully
      expect(elements).toBeDefined();
      expect(elements).toBeInstanceOf(Array);
    });

    test('should handle links without href', () => {
      const text = 'Visit <a>Link without href</a> here.';
      const elements = generator.parseTextFormatting(text);
      
      expect(elements).toBeDefined();
      expect(elements).toBeInstanceOf(Array);
    });

    test('should handle empty link text', () => {
      const text = 'Visit <a href="https://example.com"></a> here.';
      const elements = generator.parseTextFormatting(text);
      
      expect(elements).toBeDefined();
      expect(elements).toBeInstanceOf(Array);
    });

    test('should handle very long URLs', async () => {
      const longUrl = 'https://example.com/' + 'a'.repeat(1000);
      const markdown = `[Long URL](${longUrl})`;
      
      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });

    test('should handle special characters in link text', async () => {
      const markdown = `[Special chars: @#$%^&*()[]{}|\\](https://example.com)`;
      
      const parsedMarkdown = processor.parse(markdown);
      const buffer = await generator.generate(parsedMarkdown);
      
      expect(buffer).toBeInstanceOf(Buffer);
      expect(buffer.length).toBeGreaterThan(0);
    });
  });
});