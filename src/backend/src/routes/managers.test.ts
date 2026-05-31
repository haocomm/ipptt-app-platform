import { Request, Response, NextFunction } from 'express';

// Mock auth middleware
jest.mock('../middleware/auth', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.jwtPayload = { id: '507f1f77bcf86cd799439011', email: 'admin@test.com', role: 'admin' };
    next();
  },
}));

jest.mock('../middleware/roles', () => ({
  requireRole: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}));

jest.mock('../services/EventLogService', () => ({
  eventLogService: { logEvent: jest.fn().mockResolvedValue(undefined) },
}));

const mockManager = {
  _id: '507f1f77bcf86cd799439012',
  email: 'test@test.com',
  name: 'Test Manager',
  role: 'user',
  oauthProvider: 'google',
  oauthId: '123',
  createdAt: new Date(),
};

jest.mock('../models/Manager', () => {
  const chain = {
    select: jest.fn().mockReturnThis(),
    sort: jest.fn().mockReturnThis(),
    lean: jest.fn(),
  };

  return {
    Manager: {
      find: jest.fn().mockReturnValue(chain),
      findById: jest.fn().mockReturnValue({ select: jest.fn().mockReturnValue({ lean: jest.fn() }) }),
      findOne: jest.fn().mockReturnValue({ lean: jest.fn() }),
      create: jest.fn(),
      findByIdAndUpdate: jest.fn().mockReturnValue({ select: jest.fn().mockReturnValue({ lean: jest.fn() }) }),
      findByIdAndDelete: jest.fn().mockReturnValue({ lean: jest.fn() }),
    },
    _chain: chain,
    _mockManager: mockManager,
  };
});

import request from 'supertest';
import express from 'express';
import managerRoutes from './managers';
import { Manager } from '../models/Manager';

const app = express();
app.use(express.json());
app.use('/api/managers', managerRoutes);

describe('Manager Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/managers', () => {
    it('returns list of managers', async () => {
      const chain = (Manager.find as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnValue({
          sort: jest.fn().mockReturnValue({
            lean: jest.fn().mockResolvedValue([mockManager]),
          }),
        }),
      });

      const res = await request(app).get('/api/managers');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
    });
  });

  describe('GET /api/managers/:id', () => {
    it('returns 404 for non-existent manager', async () => {
      (Manager.findById as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(null),
        }),
      });

      const res = await request(app).get('/api/managers/507f1f77bcf86cd799439099');
      expect(res.status).toBe(404);
    });

    it('returns manager by id', async () => {
      (Manager.findById as jest.Mock).mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(mockManager),
        }),
      });

      const res = await request(app).get('/api/managers/507f1f77bcf86cd799439012');
      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe('test@test.com');
    });
  });

  describe('POST /api/managers', () => {
    it('creates a new manager', async () => {
      (Manager.findOne as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });
      (Manager.create as jest.Mock).mockResolvedValue({
        ...mockManager,
        toObject: () => ({ ...mockManager }),
      });

      const res = await request(app)
        .post('/api/managers')
        .send({ email: 'new@test.com', name: 'New', oauthProvider: 'google', oauthId: '456' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('rejects duplicate email', async () => {
      (Manager.findOne as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockManager),
      });

      const res = await request(app)
        .post('/api/managers')
        .send({ email: 'test@test.com', name: 'Dup', oauthProvider: 'google', oauthId: '789' });
      expect(res.status).toBe(409);
    });
  });

  describe('DELETE /api/managers/:id', () => {
    it('prevents self-deletion', async () => {
      const res = await request(app).delete('/api/managers/507f1f77bcf86cd799439011');
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SELF_DELETE');
    });

    it('deletes another manager', async () => {
      (Manager.findByIdAndDelete as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockManager),
      });

      const res = await request(app).delete('/api/managers/507f1f77bcf86cd799439012');
      expect(res.status).toBe(200);
    });
  });
});
