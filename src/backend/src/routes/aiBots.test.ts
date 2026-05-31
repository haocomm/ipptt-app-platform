import { Request, Response, NextFunction } from 'express';

jest.mock('../middleware/auth', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.jwtPayload = { id: '507f1f77bcf86cd799439011', email: 'admin@test.com', role: 'admin' };
    next();
  },
}));
jest.mock('../middleware/roles', () => ({
  requireRole: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../services/AiBotDockerService', () => ({
  aiBotDockerService: {
    getContainerStatus: jest.fn().mockResolvedValue('stopped'),
    startContainer: jest.fn().mockResolvedValue('running'),
    stopContainer: jest.fn().mockResolvedValue('stopped'),
    restartContainer: jest.fn().mockResolvedValue('running'),
    removeContainer: jest.fn().mockResolvedValue(undefined),
    getContainerLogs: jest.fn().mockResolvedValue('log output'),
  },
}));

const mockBot = {
  _id: '507f1f77bcf86cd799439012',
  name: 'Bot-1',
  containerName: 'ipptt-aibot-bot-1',
  geminiApiKey: 'key123',
  toObject: () => ({ _id: '507f1f77bcf86cd799439012', name: 'Bot-1' }),
};

jest.mock('../models/AiBot', () => ({
  AiBot: {
    find: jest.fn().mockReturnValue({ sort: jest.fn().mockReturnValue({ lean: jest.fn() }) }),
    findById: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    findByIdAndUpdate: jest.fn().mockReturnValue({ lean: jest.fn() }),
    findByIdAndDelete: jest.fn(),
  },
}));

import request from 'supertest';
import express from 'express';
import aiBotRoutes from './aiBots';
import { AiBot } from '../models/AiBot';

const app = express();
app.use(express.json());
app.use('/api/ai-bots', aiBotRoutes);

describe('AI Bot Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/ai-bots', () => {
    it('returns list with container status', async () => {
      (AiBot.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([mockBot]),
        }),
      });

      const res = await request(app).get('/api/ai-bots');
      expect(res.status).toBe(200);
      expect(res.body.data[0].geminiApiKey).toBe('••••••••');
    });
  });

  describe('POST /api/ai-bots', () => {
    it('creates bot', async () => {
      (AiBot.findOne as jest.Mock).mockResolvedValue(null);
      (AiBot.create as jest.Mock).mockResolvedValue(mockBot);

      const res = await request(app)
        .post('/api/ai-bots')
        .send({ name: 'Bot-1', geminiApiKey: 'key123' });
      expect(res.status).toBe(201);
    });

    it('rejects duplicate name', async () => {
      (AiBot.findOne as jest.Mock).mockResolvedValue(mockBot);

      const res = await request(app)
        .post('/api/ai-bots')
        .send({ name: 'Bot-1', geminiApiKey: 'key123' });
      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/ai-bots/:id/start', () => {
    it('starts bot container', async () => {
      (AiBot.findById as jest.Mock).mockResolvedValue(mockBot);

      const res = await request(app).post('/api/ai-bots/507f1f77bcf86cd799439012/start');
      expect(res.status).toBe(200);
      expect(res.body.data.containerStatus).toBe('running');
    });

    it('returns 404 for missing bot', async () => {
      (AiBot.findById as jest.Mock).mockResolvedValue(null);

      const res = await request(app).post('/api/ai-bots/507f1f77bcf86cd799439012/start');
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/ai-bots/:id', () => {
    it('deletes bot and removes container', async () => {
      (AiBot.findById as jest.Mock).mockResolvedValue(mockBot);
      (AiBot.findByIdAndDelete as jest.Mock).mockResolvedValue(mockBot);

      const res = await request(app).delete('/api/ai-bots/507f1f77bcf86cd799439012');
      expect(res.status).toBe(200);
    });
  });
});
