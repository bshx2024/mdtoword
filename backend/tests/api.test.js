const request = require('supertest');
const { app } = require('../src/app');

describe('API Endpoints', () => {
  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);
      
      expect(response.body).toEqual({
        status: 'OK',
        message: 'Markdown to Word Converter Backend is running'
      });
    });
  });

  describe('GET /api', () => {
    it('should return API information', async () => {
      const response = await request(app)
        .get('/api')
        .expect(200);
      
      expect(response.body).toHaveProperty('message');
      expect(response.body).toHaveProperty('endpoints');
      expect(response.body.endpoints).toHaveProperty('convert');
      expect(response.body.endpoints).toHaveProperty('status');
      expect(response.body.endpoints).toHaveProperty('download');
    });
  });

  describe('POST /api/convert', () => {
    it('should create a conversion task with valid markdown content', async () => {
      const markdownContent = '# Test Heading\n\nThis is a test paragraph.';
      
      const response = await request(app)
        .post('/api/convert')
        .send({ content: markdownContent })
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(response.body).toHaveProperty('fileId');
      expect(response.body).toHaveProperty('fileName');
      expect(response.body.status).toBe('pending');
    });

    it('should create a conversion task with options', async () => {
      const markdownContent = '# Test Heading\n\n| Col1 | Col2 |\n|------|------|\n| A | B |';
      const options = {
        preserveImages: true,
        tableStyle: 'modern',
        codeBlockStyle: 'github'
      };
      
      const response = await request(app)
        .post('/api/convert')
        .send({ content: markdownContent, options })
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(response.body).toHaveProperty('fileId');
    });

    it('should return error for missing content', async () => {
      const response = await request(app)
        .post('/api/convert')
        .send({})
        .expect(400);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_INPUT');
    });

    it('should return error for invalid content type', async () => {
      const response = await request(app)
        .post('/api/convert')
        .send({ content: 123 })
        .expect(400);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_INPUT');
    });
  });

  describe('GET /api/status/:fileId', () => {
    let taskId;

    beforeEach(async () => {
      // Create a task first
      const response = await request(app)
        .post('/api/convert')
        .send({ content: '# Test' });
      taskId = response.body.fileId;
    });

    it('should return task status for valid fileId', async () => {
      const response = await request(app)
        .get(`/api/status/${taskId}`)
        .expect(200);
      
      expect(response.body.success).toBe(true);
      expect(response.body.fileId).toBe(taskId);
      expect(response.body.status).toBe('pending');
      expect(response.body).toHaveProperty('progress');
      expect(response.body).toHaveProperty('createdAt');
    });

    it('should return error for missing fileId', async () => {
      const response = await request(app)
        .get('/api/status/')
        .expect(404); // Express returns 404 for missing route params
    });

    it('should return error for non-existent fileId', async () => {
      const response = await request(app)
        .get('/api/status/non-existent-id')
        .expect(404);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('TASK_NOT_FOUND');
    });
  });

  describe('GET /api/download/:fileId', () => {
    let taskId;

    beforeEach(async () => {
      // Create a task first
      const response = await request(app)
        .post('/api/convert')
        .send({ content: '# Test' });
      taskId = response.body.fileId;
    });

    it('should return error for task not completed', async () => {
      const response = await request(app)
        .get(`/api/download/${taskId}`)
        .expect(400);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FILE_NOT_READY');
    });

    it('should return error for missing fileId', async () => {
      const response = await request(app)
        .get('/api/download/')
        .expect(404); // Express returns 404 for missing route params
    });

    it('should return error for non-existent fileId', async () => {
      const response = await request(app)
        .get('/api/download/non-existent-id')
        .expect(404);
      
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('TASK_NOT_FOUND');
    });
  });
});