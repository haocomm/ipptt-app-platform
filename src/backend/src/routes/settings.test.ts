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

const mockDb = {
  collection: jest.fn().mockReturnValue({
    indexes: jest.fn().mockResolvedValue([{ expireAfterSeconds: 7776000 }]),
  }),
  command: jest.fn().mockResolvedValue({}),
};

jest.mock('mongoose', () => ({
  connection: { db: mockDb },
}));

import request from 'supertest';
import express from 'express';
import settingsRoutes from './settings';

const app = express();
app.use(express.json());
app.use('/api/settings', settingsRoutes);

describe('Settings Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/settings/log-retention', () => {
    it('returns current retention days', async () => {
      const res = await request(app).get('/api/settings/log-retention');
      expect(res.status).toBe(200);
      expect(res.body.data.retentionDays).toBe(90);
    });
  });

  describe('PUT /api/settings/log-retention', () => {
    it('updates retention days', async () => {
      const res = await request(app)
        .put('/api/settings/log-retention')
        .send({ retentionDays: 30 });
      expect(res.status).toBe(200);
      expect(res.body.data.retentionDays).toBe(30);
    });

    it('rejects invalid retention days', async () => {
      const res = await request(app)
        .put('/api/settings/log-retention')
        .send({ retentionDays: 5000 });
      expect(res.status).toBe(400);
    });
  });
});
