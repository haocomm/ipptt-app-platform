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
jest.mock('../services/EventLogService', () => ({
  eventLogService: { logEvent: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('../services/MqttService', () => ({
  mqttService: { sendCommand: jest.fn().mockResolvedValue(undefined) },
}));
jest.mock('../services/MqttCredentialService', () => ({
  mqttCredentialService: {
    generateUsername: jest.fn().mockReturnValue('tk-device-01'),
    generatePassword: jest.fn().mockReturnValue('randpass123'),
    addUser: jest.fn().mockResolvedValue(undefined),
    removeUser: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('../services/TraccarService', () => ({
  traccarService: {
    createDevice: jest.fn().mockResolvedValue(42),
    linkDeviceToGeofences: jest.fn().mockResolvedValue(undefined),
    updateDevice: jest.fn().mockResolvedValue(undefined),
    deleteDevice: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

const mockDevice = {
  _id: '507f1f77bcf86cd799439012',
  name: 'Device-01',
  apiKey: 'uuid-key',
  mqttUsername: 'tk-device-01',
  traccarId: 42,
  isMuted: false,
  toObject: () => ({ _id: '507f1f77bcf86cd799439012', name: 'Device-01' }),
  save: jest.fn().mockResolvedValue(undefined),
};

jest.mock('../models/Device', () => ({
  Device: {
    find: jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn(),
    }),
    findById: jest.fn(),
    create: jest.fn(),
    findByIdAndUpdate: jest.fn().mockReturnValue({ lean: jest.fn() }),
    findByIdAndDelete: jest.fn().mockReturnValue({ lean: jest.fn() }),
    countDocuments: jest.fn(),
  },
}));

import request from 'supertest';
import express from 'express';
import deviceRoutes from './devices';
import { Device } from '../models/Device';

const app = express();
app.use(express.json());
app.use('/api/devices', deviceRoutes);

describe('Device Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/devices', () => {
    it('returns paginated device list', async () => {
      (Device.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              lean: jest.fn().mockResolvedValue([mockDevice]),
            }),
          }),
        }),
      });
      (Device.countDocuments as jest.Mock).mockResolvedValue(1);

      const res = await request(app).get('/api/devices');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.pagination).toBeDefined();
    });
  });

  describe('GET /api/devices/:id', () => {
    it('returns device by id', async () => {
      (Device.findById as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockDevice),
      });

      const res = await request(app).get('/api/devices/507f1f77bcf86cd799439012');
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Device-01');
    });

    it('returns 404 for non-existent device', async () => {
      (Device.findById as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app).get('/api/devices/507f1f77bcf86cd799439012');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/devices', () => {
    it('creates device with auto-generated credentials', async () => {
      (Device.create as jest.Mock).mockResolvedValue({
        ...mockDevice,
        toObject: () => ({ ...mockDevice }),
      });

      const res = await request(app)
        .post('/api/devices')
        .send({ name: 'Device-01' });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);

      // Verify no geofence linking happens on device creation (DA-03)
      const { traccarService: mockedTraccarService } = require('../services/TraccarService');
      expect(mockedTraccarService.linkDeviceToGeofences).not.toHaveBeenCalled();
    });
  });

  describe('PUT /api/devices/:id', () => {
    it('updates device', async () => {
      (Device.findByIdAndUpdate as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue({ ...mockDevice, name: 'Updated' }),
      });

      const res = await request(app)
        .put('/api/devices/507f1f77bcf86cd799439012')
        .send({ name: 'Updated' });
      expect(res.status).toBe(200);
    });

    it('returns 404 for non-existent device', async () => {
      (Device.findByIdAndUpdate as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app)
        .put('/api/devices/507f1f77bcf86cd799439012')
        .send({ name: 'X' });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/devices/:id', () => {
    it('deletes device and cleans up', async () => {
      (Device.findByIdAndDelete as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockDevice),
      });

      const res = await request(app).delete('/api/devices/507f1f77bcf86cd799439012');
      expect(res.status).toBe(200);
    });

    it('returns 404 for non-existent device', async () => {
      (Device.findByIdAndDelete as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app).delete('/api/devices/507f1f77bcf86cd799439012');
      expect(res.status).toBe(404);
    });
  });

  describe('POST /api/devices/:id/command', () => {
    it('sends valid command', async () => {
      (Device.findById as jest.Mock).mockResolvedValue(mockDevice);

      const res = await request(app)
        .post('/api/devices/507f1f77bcf86cd799439012/command')
        .send({ command: 'mute' });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('rejects invalid command', async () => {
      const res = await request(app)
        .post('/api/devices/507f1f77bcf86cd799439012/command')
        .send({ command: 'invalid' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_COMMAND');
    });
  });
});
