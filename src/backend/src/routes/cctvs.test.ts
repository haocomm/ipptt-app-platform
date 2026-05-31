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

const mockCctv = {
  _id: '507f1f77bcf86cd799439012',
  cctvId: 'CAM-001',
  name: 'Front Gate',
  lat: 13.7563,
  lng: 100.5018,
  streamUrl: 'https://stream.example.com/cam1',
  source: 'pattaya',
  toObject: () => ({ _id: '507f1f77bcf86cd799439012', name: 'Front Gate' }),
};

jest.mock('../models/Cctv', () => ({
  Cctv: {
    find: jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn(),
    }),
    findById: jest.fn().mockReturnValue({ lean: jest.fn() }),
    create: jest.fn(),
    findByIdAndUpdate: jest.fn().mockReturnValue({ lean: jest.fn() }),
    findByIdAndDelete: jest.fn().mockReturnValue({ lean: jest.fn() }),
    countDocuments: jest.fn(),
    distinct: jest.fn(),
    updateOne: jest.fn(),
  },
}));

import request from 'supertest';
import express from 'express';
import cctvRoutes from './cctvs';
import { Cctv } from '../models/Cctv';

const app = express();
app.use(express.json());
app.use('/api/cctvs', cctvRoutes);

describe('CCTV Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/cctvs', () => {
    it('returns paginated list', async () => {
      (Cctv.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([mockCctv]),
            }),
          }),
        }),
      });
      (Cctv.countDocuments as jest.Mock).mockResolvedValue(1);

      const res = await request(app).get('/api/cctvs');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
    });
  });

  describe('GET /api/cctvs/sources', () => {
    it('returns distinct sources', async () => {
      (Cctv.distinct as jest.Mock).mockResolvedValue(['pattaya', 'nakhon']);

      const res = await request(app).get('/api/cctvs/sources');
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual(['pattaya', 'nakhon']);
    });
  });

  describe('POST /api/cctvs', () => {
    it('creates CCTV', async () => {
      (Cctv.create as jest.Mock).mockResolvedValue(mockCctv);

      const res = await request(app).post('/api/cctvs').send({
        cctvId: 'CAM-001', name: 'Front Gate', lat: 13.7563, lng: 100.5018,
        streamUrl: 'https://stream.example.com/cam1', source: 'pattaya',
      });
      expect(res.status).toBe(201);
    });
  });

  describe('DELETE /api/cctvs/:id', () => {
    it('deletes CCTV', async () => {
      (Cctv.findByIdAndDelete as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockCctv),
      });

      const res = await request(app).delete('/api/cctvs/507f1f77bcf86cd799439012');
      expect(res.status).toBe(200);
    });

    it('returns 404 for missing CCTV', async () => {
      (Cctv.findByIdAndDelete as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app).delete('/api/cctvs/507f1f77bcf86cd799439012');
      expect(res.status).toBe(404);
    });
  });
});
