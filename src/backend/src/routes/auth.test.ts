import { Request, Response, NextFunction } from 'express';

jest.mock('../middleware/auth', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.jwtPayload = { id: '507f1f77bcf86cd799439011', email: 'admin@test.com', role: 'admin' };
    next();
  },
}));
jest.mock('../services/EventLogService', () => ({
  eventLogService: { logEvent: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../config', () => ({
  config: {
    clientUrl: 'http://localhost:3000',
    jwt: { secret: 'test-secret', refreshSecret: 'test-refresh-secret', expiresIn: '1h', refreshExpiresIn: '7d' },
    oauth: { google: {}, azure: {}, line: { channelId: '', channelSecret: '' } },
    traccar: {},
    mqtt: {},
  },
}));

const mockManager = {
  _id: '507f1f77bcf86cd799439011',
  email: 'admin@test.com',
  name: 'Admin',
  role: 'admin',
  refreshToken: 'stored-refresh-token',
  save: jest.fn(),
};

jest.mock('../models/Manager', () => ({
  Manager: {
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn().mockResolvedValue(undefined),
  },
}));

jest.mock('passport', () => ({
  authenticate: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}));

import request from 'supertest';
import express from 'express';
import authRoutes from './auth';
import { Manager } from '../models/Manager';
import { generateRefreshToken } from '../utils/jwt';

const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);

describe('Auth Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('POST /api/auth/refresh', () => {
    it('returns 400 when no refresh token', async () => {
      const res = await request(app).post('/api/auth/refresh').send({});
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('MISSING_TOKEN');
    });

    it('returns 401 for invalid refresh token', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' });
      expect(res.status).toBe(401);
    });

    it('issues new tokens with valid refresh token', async () => {
      const token = generateRefreshToken({ id: mockManager._id, email: mockManager.email, role: mockManager.role });
      (Manager.findById as jest.Mock).mockResolvedValue({ ...mockManager, refreshToken: token });
      (Manager.findByIdAndUpdate as jest.Mock).mockResolvedValue(undefined);

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: token });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
    });
  });

  describe('POST /api/auth/logout', () => {
    it('clears refresh token', async () => {
      const res = await request(app).post('/api/auth/logout');
      expect(res.status).toBe(200);
      expect(Manager.findByIdAndUpdate).toHaveBeenCalledWith('507f1f77bcf86cd799439011', { refreshToken: null });
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns current user', async () => {
      (Manager.findById as jest.Mock).mockReturnValue({
        select: jest.fn().mockResolvedValue(mockManager),
      });

      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe('admin@test.com');
    });

    it('returns 404 when user not found', async () => {
      (Manager.findById as jest.Mock).mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(404);
    });
  });
});
