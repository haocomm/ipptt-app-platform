import express, { Request, Response, NextFunction } from 'express';
import request from 'supertest';

jest.mock('../middleware/auth', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.jwtPayload = { id: '507f1f77bcf86cd799439011', email: 'admin@test.com', role: 'admin' };
    next();
  },
}));
jest.mock('../middleware/roles', () => ({
  requireRole: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}));
jest.mock('../middleware/deviceApiKey', () => ({
  authenticateDeviceApiKey: (_req: Request, _res: Response, next: NextFunction) => next(),
}));

const mockTemplates = [
  { _id: 'tpl1', name: 'Template A', templateXml: '<xml/>', variables: {} },
  { _id: 'tpl2', name: 'Template B', templateXml: '<xml2/>', variables: {} },
];

jest.mock('../models/ConfigTemplate', () => ({
  ConfigTemplate: {
    find: jest.fn().mockReturnValue({ sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue(mockTemplates) }) }),
    create: jest.fn().mockResolvedValue({ _id: 'tpl3', name: 'New', toObject: () => ({ _id: 'tpl3', name: 'New' }) }),
    findByIdAndUpdate: jest.fn().mockReturnValue({ lean: jest.fn() }),
    findByIdAndDelete: jest.fn().mockReturnValue({ lean: jest.fn() }),
  },
}));

jest.mock('../services/ProvisionService', () => ({
  provisionService: {
    validateXml: jest.fn().mockResolvedValue({ valid: true }),
    getLatestConfig: jest.fn(),
    assignTemplate: jest.fn(),
    getConfigHistory: jest.fn().mockResolvedValue([]),
    rollbackToVersion: jest.fn(),
  },
}));

jest.mock('../services/EventLogService', () => ({
  eventLogService: { logEvent: jest.fn().mockResolvedValue(undefined) },
}));

import provisionRouter from './provision';
import { provisionService } from '../services/ProvisionService';
import { ConfigTemplate } from '../models/ConfigTemplate';

const app = express();
app.use(express.json());
app.use('/api/provision', provisionRouter);

describe('Provision Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/provision/templates', () => {
    it('returns list of templates', async () => {
      const res = await request(app).get('/api/provision/templates');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
    });
  });

  describe('POST /api/provision/templates', () => {
    it('creates a template with valid XML', async () => {
      const res = await request(app)
        .post('/api/provision/templates')
        .send({ name: 'New', templateXml: '<provision/>' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('rejects invalid XML', async () => {
      (provisionService.validateXml as jest.Mock).mockResolvedValueOnce({
        valid: false,
        error: 'Malformed XML',
      });
      const res = await request(app)
        .post('/api/provision/templates')
        .send({ name: 'Bad', templateXml: 'not-xml' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_XML');
    });
  });

  describe('DELETE /api/provision/templates/:id', () => {
    it('deletes existing template', async () => {
      (ConfigTemplate.findByIdAndDelete as jest.Mock).mockReturnValueOnce({
        lean: jest.fn().mockResolvedValue({ _id: 'tpl1', name: 'Template A' }),
      });
      const res = await request(app).delete('/api/provision/templates/507f1f77bcf86cd799439011');
      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe('Template deleted');
    });

    it('returns 404 for missing template', async () => {
      (ConfigTemplate.findByIdAndDelete as jest.Mock).mockReturnValueOnce({
        lean: jest.fn().mockResolvedValue(null),
      });
      const res = await request(app).delete('/api/provision/templates/507f1f77bcf86cd799439011');
      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/provision/:deviceId/config.xml', () => {
    it('returns XML config for device', async () => {
      (provisionService.getLatestConfig as jest.Mock).mockResolvedValueOnce({
        configXml: '<provision>test</provision>',
      });
      const res = await request(app).get('/api/provision/507f1f77bcf86cd799439011/config.xml');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/xml');
      expect(res.text).toBe('<provision>test</provision>');
    });

    it('returns 404 when no config found', async () => {
      (provisionService.getLatestConfig as jest.Mock).mockResolvedValueOnce(null);
      const res = await request(app).get('/api/provision/507f1f77bcf86cd799439011/config.xml');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/provision/:deviceId/assign', () => {
    it('assigns template to device', async () => {
      (provisionService.assignTemplate as jest.Mock).mockResolvedValueOnce({
        version: 1,
        toObject: () => ({ version: 1, deviceId: 'dev1' }),
      });
      const res = await request(app)
        .post('/api/provision/507f1f77bcf86cd799439011/assign')
        .send({ templateId: '507f1f77bcf86cd799439012' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('returns 400 on assign failure', async () => {
      (provisionService.assignTemplate as jest.Mock).mockRejectedValueOnce(new Error('Template not found'));
      const res = await request(app)
        .post('/api/provision/507f1f77bcf86cd799439011/assign')
        .send({ templateId: '507f1f77bcf86cd799439012' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ASSIGN_FAILED');
    });
  });

  describe('GET /api/provision/:deviceId/history', () => {
    it('returns config history', async () => {
      const res = await request(app).get('/api/provision/507f1f77bcf86cd799439011/history');
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
    });
  });
});
