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
jest.mock('../config', () => ({
  config: {
    traccar: { apiUrl: 'http://traccar:8082/api', email: 'admin', password: 'admin' },
  },
}));

jest.mock('../services/TraccarService', () => ({
  traccarService: {
    linkGeofenceToDevices: jest.fn().mockResolvedValue(undefined),
    getPermissionsByGeofence: jest.fn(),
    reconcileGeofenceAssignments: jest.fn(),
  },
}));

const mockAxiosClient = {
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
};
jest.mock('axios', () => ({
  create: jest.fn().mockReturnValue(mockAxiosClient),
}));

jest.mock('../models/GeofenceAlert', () => ({
  GeofenceAlert: {
    find: jest.fn().mockReturnValue({
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn(),
    }),
    countDocuments: jest.fn(),
  },
}));

const mockGeofenceDeviceLink = {
  find: jest.fn(),
  deleteOne: jest.fn(),
  updateOne: jest.fn(),
};
jest.mock('../models/GeofenceDeviceLink', () => ({
  GeofenceDeviceLink: mockGeofenceDeviceLink,
}));

import request from 'supertest';
import express from 'express';
import geofenceRoutes from './geofences';
import { GeofenceAlert } from '../models/GeofenceAlert';
import { traccarService } from '../services/TraccarService';

const app = express();
app.use(express.json());
app.use('/api/geofences', geofenceRoutes);

describe('Geofence Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/geofences', () => {
    it('returns geofences from Traccar', async () => {
      mockAxiosClient.get.mockResolvedValue({ data: [{ id: 1, name: 'Zone A' }] });

      const res = await request(app).get('/api/geofences');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
    });

    it('returns 502 on Traccar error', async () => {
      mockAxiosClient.get.mockRejectedValue(new Error('timeout'));

      const res = await request(app).get('/api/geofences');
      expect(res.status).toBe(502);
    });
  });

  describe('POST /api/geofences', () => {
    it('creates geofence and does NOT link any devices when deviceIds omitted', async () => {
      mockAxiosClient.post.mockResolvedValue({ data: { id: 2, name: 'Zone B' } });

      const res = await request(app)
        .post('/api/geofences')
        .send({ name: 'Zone B', area: 'CIRCLE (13.7 100.5, 500)' });
      expect(res.status).toBe(201);
      expect(traccarService.linkGeofenceToDevices).not.toHaveBeenCalled();
    });

    it('creates geofence and links to specified devices when deviceIds provided', async () => {
      mockAxiosClient.post.mockResolvedValue({ data: { id: 2, name: 'Zone B' } });

      const res = await request(app)
        .post('/api/geofences')
        .send({ name: 'Zone B', area: 'CIRCLE (13.7 100.5, 500)', deviceIds: [1, 2] });
      expect(res.status).toBe(201);
      expect(traccarService.linkGeofenceToDevices).toHaveBeenCalledWith(2, [1, 2]);
    });

    it('creates geofence with no device links when deviceIds is empty array', async () => {
      mockAxiosClient.post.mockResolvedValue({ data: { id: 2, name: 'Zone B' } });

      const res = await request(app)
        .post('/api/geofences')
        .send({ name: 'Zone B', area: 'CIRCLE (13.7 100.5, 500)', deviceIds: [] });
      expect(res.status).toBe(201);
      expect(traccarService.linkGeofenceToDevices).not.toHaveBeenCalled();
    });

    it('returns 400 when name/area missing', async () => {
      const res = await request(app)
        .post('/api/geofences')
        .send({ name: '' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/geofences/device-counts', () => {
    beforeEach(() => {
      mockGeofenceDeviceLink.find.mockReset();
    });

    it('returns counts grouped by geofenceId', async () => {
      mockGeofenceDeviceLink.find.mockResolvedValue([
        { deviceId: 1, geofenceId: 10 },
        { deviceId: 2, geofenceId: 10 },
        { deviceId: 3, geofenceId: 20 },
      ]);

      const res = await request(app).get('/api/geofences/device-counts');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({ 10: 2, 20: 1 });
    });

    it('returns empty object when no links exist', async () => {
      mockGeofenceDeviceLink.find.mockResolvedValue([]);

      const res = await request(app).get('/api/geofences/device-counts');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({});
    });

    it('returns 502 on MongoDB error', async () => {
      mockGeofenceDeviceLink.find.mockRejectedValue(new Error('mongo down'));

      const res = await request(app).get('/api/geofences/device-counts');
      expect(res.status).toBe(502);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Failed to fetch device counts');
    });

    it('does not conflict with /:id/devices route', async () => {
      mockAxiosClient.get.mockResolvedValue({ data: [{ id: 1, name: 'Dev1', uniqueId: 'abc', status: 'online' }, { id: 2, name: 'Dev2', uniqueId: 'def', status: 'offline' }] });
      (traccarService.getPermissionsByGeofence as jest.Mock).mockResolvedValue([{ id: 10, deviceId: 1, geofenceId: 5 }]);

      const res = await request(app).get('/api/geofences/5/devices');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data[0]).toMatchObject({ id: 1, name: 'Dev1', isLinked: true });
    });
  });

  describe('GET /api/geofences/:id/devices', () => {
    it('returns devices with isLinked status', async () => {
      mockAxiosClient.get.mockResolvedValue({ data: [{ id: 1, name: 'Dev1', uniqueId: 'abc', status: 'online' }, { id: 2, name: 'Dev2', uniqueId: 'def', status: 'offline' }] });
      (traccarService.getPermissionsByGeofence as jest.Mock).mockResolvedValue([{ id: 10, deviceId: 1, geofenceId: 5 }]);

      const res = await request(app).get('/api/geofences/5/devices');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0]).toMatchObject({ id: 1, name: 'Dev1', isLinked: true });
      expect(res.body.data[1]).toMatchObject({ id: 2, name: 'Dev2', isLinked: false });
    });

    it('returns 502 on Traccar error', async () => {
      mockAxiosClient.get.mockRejectedValue(new Error('traccar down'));

      const res = await request(app).get('/api/geofences/5/devices');
      expect(res.status).toBe(502);
    });
  });

  describe('PUT /api/geofences/:id/assign', () => {
    it('reconciles assignments and returns 200 with deviceCount', async () => {
      (traccarService.reconcileGeofenceAssignments as jest.Mock).mockResolvedValue(undefined);

      const res = await request(app)
        .put('/api/geofences/5/assign')
        .send({ deviceIds: [1, 2] });
      expect(res.status).toBe(200);
      expect(traccarService.reconcileGeofenceAssignments).toHaveBeenCalledWith(5, [1, 2]);
      expect(res.body.data.deviceCount).toBe(2);
    });

    it('returns 400 when deviceIds is missing', async () => {
      const res = await request(app)
        .put('/api/geofences/5/assign')
        .send({});
      expect(res.status).toBe(400);
      expect(traccarService.reconcileGeofenceAssignments).not.toHaveBeenCalled();
    });

    it('returns 400 when deviceIds is not an array', async () => {
      const res = await request(app)
        .put('/api/geofences/5/assign')
        .send({ deviceIds: 'not-an-array' });
      expect(res.status).toBe(400);
      expect(traccarService.reconcileGeofenceAssignments).not.toHaveBeenCalled();
    });

    it('returns 502 when reconcileGeofenceAssignments rejects', async () => {
      (traccarService.reconcileGeofenceAssignments as jest.Mock).mockRejectedValue(new Error('traccar error'));

      const res = await request(app)
        .put('/api/geofences/5/assign')
        .send({ deviceIds: [1] });
      expect(res.status).toBe(502);
    });
  });

  describe('PUT /api/geofences/:id (update)', () => {
    it('does NOT match /5/assign as generic update', async () => {
      // PUT /5/assign should NOT hit the generic PUT /:id handler
      mockAxiosClient.get.mockResolvedValue({ data: { id: 5, name: 'Zone A', area: 'CIRCLE' } });
      mockAxiosClient.put.mockResolvedValue({ data: { id: 5, name: 'Updated' } });

      const res = await request(app)
        .put('/api/geofences/5')
        .send({ name: 'Updated' });
      expect(res.status).toBe(200);
      // This confirms the generic PUT /:id route still works for actual geofence IDs
      expect(mockAxiosClient.get).toHaveBeenCalledWith('/geofences/5');
    });
  });

  describe('DELETE /api/geofences/:id', () => {
    it('deletes geofence', async () => {
      mockAxiosClient.delete.mockResolvedValue({});

      const res = await request(app).delete('/api/geofences/1');
      expect(res.status).toBe(200);
    });

    it('returns 404 when geofence not found', async () => {
      mockAxiosClient.delete.mockRejectedValue({ response: { status: 404 } });

      const res = await request(app).delete('/api/geofences/999');
      expect(res.status).toBe(404);
    });
  });

  describe('GET /api/geofences/alerts', () => {
    it('returns paginated alerts', async () => {
      const mockLean = jest.fn().mockResolvedValue([{ type: 'geofenceEnter' }]);
      (GeofenceAlert.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: mockLean,
      });
      (GeofenceAlert.countDocuments as jest.Mock).mockResolvedValue(1);

      const res = await request(app).get('/api/geofences/alerts');
      expect(res.status).toBe(200);
      expect(res.body.pagination).toBeDefined();
    });

    it('filters by since parameter', async () => {
      const mockLean = jest.fn().mockResolvedValue([{ type: 'geofenceEnter', eventTime: new Date('2026-05-25T11:00:00Z') }]);
      (GeofenceAlert.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: mockLean,
      });
      (GeofenceAlert.countDocuments as jest.Mock).mockResolvedValue(1);

      const res = await request(app).get('/api/geofences/alerts?since=2026-05-25T10:00:00.000Z');
      expect(res.status).toBe(200);

      const findFilter = (GeofenceAlert.find as jest.Mock).mock.calls[0][0];
      expect(findFilter.eventTime).toBeDefined();
      expect(findFilter.eventTime.$gt).toBeInstanceOf(Date);
      expect((findFilter.eventTime.$gt as Date).toISOString()).toBe('2026-05-25T10:00:00.000Z');
    });

    it('returns 400 for invalid since parameter', async () => {
      const res = await request(app).get('/api/geofences/alerts?since=not-a-date');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(GeofenceAlert.find).not.toHaveBeenCalled();
    });

    it('works with pagination and since combined', async () => {
      const mockLean = jest.fn().mockResolvedValue([{ type: 'geofenceEnter' }, { type: 'geofenceExit' }]);
      (GeofenceAlert.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: mockLean,
      });
      (GeofenceAlert.countDocuments as jest.Mock).mockResolvedValue(2);

      const res = await request(app).get('/api/geofences/alerts?since=2026-05-25T10:00:00.000Z&page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body.pagination).toBeDefined();
      expect((GeofenceAlert.find as jest.Mock).mock.calls[0][0].eventTime.$gt).toBeInstanceOf(Date);
    });
  });
});
