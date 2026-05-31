import { Request, Response, NextFunction } from 'express';

jest.mock('../middleware/auth', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.jwtPayload = { id: '507f1f77bcf86cd799439011', email: 'admin@test.com', role: 'admin' };
    next();
  },
}));
jest.mock('../services/TraccarService', () => ({
  traccarService: {
    getPositions: jest.fn(),
    getPositionHistory: jest.fn(),
  },
}));
jest.mock('../models/Device', () => ({
  Device: {
    findById: jest.fn().mockReturnValue({ lean: jest.fn() }),
  },
}));

import request from 'supertest';
import express from 'express';
import locationRoutes from './locations';
import { traccarService } from '../services/TraccarService';
import { Device } from '../models/Device';

const app = express();
app.use(express.json());
app.use('/api/locations', locationRoutes);

describe('Location Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/locations', () => {
    it('returns all positions', async () => {
      (traccarService.getPositions as jest.Mock).mockResolvedValue([{ lat: 13.7, lng: 100.5 }]);

      const res = await request(app).get('/api/locations');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
    });

    it('returns 503 when Traccar unavailable', async () => {
      (traccarService.getPositions as jest.Mock).mockRejectedValue(new Error('timeout'));

      const res = await request(app).get('/api/locations');
      expect(res.status).toBe(503);
    });
  });

  describe('GET /api/locations/:deviceId', () => {
    it('returns 400 when from/to missing', async () => {
      const res = await request(app).get('/api/locations/507f1f77bcf86cd799439012');
      expect(res.status).toBe(400);
    });

    it('returns 404 when device not found', async () => {
      (Device.findById as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app)
        .get('/api/locations/507f1f77bcf86cd799439012?from=2024-01-01&to=2024-12-31');
      expect(res.status).toBe(404);
    });

    it('returns position history', async () => {
      (Device.findById as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue({ _id: 'x', traccarId: 42 }),
      });
      (traccarService.getPositionHistory as jest.Mock).mockResolvedValue([]);

      const res = await request(app)
        .get('/api/locations/507f1f77bcf86cd799439012?from=2024-01-01&to=2024-12-31');
      expect(res.status).toBe(200);
    });
  });
});
