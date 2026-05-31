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
jest.mock('../services/DockerService', () => ({
  dockerService: {
    getContainerStatus: jest.fn().mockResolvedValue('stopped'),
    startContainer: jest.fn().mockResolvedValue('running'),
    stopContainer: jest.fn().mockResolvedValue('stopped'),
    restartContainer: jest.fn().mockResolvedValue('running'),
    removeContainer: jest.fn().mockResolvedValue(undefined),
    getContainerLogs: jest.fn().mockResolvedValue('log output'),
  },
}));

const mockGateway = {
  _id: '507f1f77bcf86cd799439012',
  name: 'Test Gateway',
  containerName: 'ipptt-mumsi-test-gateway',
  sip: { host: 'sip.local', port: 5060, user: 'u', password: 'p' },
  mumble: { host: 'mumble.local', port: 64738, user: 'mu', password: '', channelNameExpression: 'Root' },
  app: { channel: 'main', pin: '9999' },
  toObject: () => ({ _id: '507f1f77bcf86cd799439012', name: 'Test Gateway' }),
  save: jest.fn().mockResolvedValue(undefined),
};

jest.mock('../models/SipGateway', () => ({
  SipGateway: {
    find: jest.fn().mockReturnValue({ sort: jest.fn().mockReturnValue({ lean: jest.fn() }) }),
    findById: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    findByIdAndDelete: jest.fn(),
  },
}));

import request from 'supertest';
import express from 'express';
import sipRoutes from './sipGateways';
import { SipGateway } from '../models/SipGateway';

const app = express();
app.use(express.json());
app.use('/api/sip-gateways', sipRoutes);

describe('SIP Gateway Routes', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('GET /api/sip-gateways', () => {
    it('returns list with masked passwords', async () => {
      (SipGateway.find as jest.Mock).mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([mockGateway]),
        }),
      });

      const res = await request(app).get('/api/sip-gateways');
      expect(res.status).toBe(200);
      expect(res.body.data[0].sip.password).toBe('••••••••');
    });
  });

  describe('POST /api/sip-gateways', () => {
    it('creates gateway', async () => {
      (SipGateway.findOne as jest.Mock).mockResolvedValue(null);
      (SipGateway.create as jest.Mock).mockResolvedValue(mockGateway);

      const res = await request(app).post('/api/sip-gateways').send({
        name: 'Test Gateway',
        sip: { host: 'sip.local', user: 'u', password: 'p' },
        mumble: { host: 'mumble.local', user: 'mu', channelNameExpression: 'Root' },
        app: { channel: 'main' },
      });
      expect(res.status).toBe(201);
    });

    it('rejects duplicate', async () => {
      (SipGateway.findOne as jest.Mock).mockResolvedValue(mockGateway);

      const res = await request(app).post('/api/sip-gateways').send({
        name: 'Test Gateway',
        sip: { host: 'sip.local', user: 'u', password: 'p' },
        mumble: { host: 'mumble.local', user: 'mu', channelNameExpression: 'Root' },
        app: { channel: 'main' },
      });
      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/sip-gateways/:id/start', () => {
    it('starts container', async () => {
      (SipGateway.findById as jest.Mock).mockResolvedValue(mockGateway);

      const res = await request(app).post('/api/sip-gateways/507f1f77bcf86cd799439012/start');
      expect(res.status).toBe(200);
      expect(res.body.data.containerStatus).toBe('running');
    });

    it('returns 404 for missing gateway', async () => {
      (SipGateway.findById as jest.Mock).mockResolvedValue(null);

      const res = await request(app).post('/api/sip-gateways/507f1f77bcf86cd799439012/start');
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/sip-gateways/:id', () => {
    it('deletes gateway and removes container', async () => {
      (SipGateway.findById as jest.Mock).mockResolvedValue(mockGateway);
      (SipGateway.findByIdAndDelete as jest.Mock).mockResolvedValue(mockGateway);

      const res = await request(app).delete('/api/sip-gateways/507f1f77bcf86cd799439012');
      expect(res.status).toBe(200);
    });
  });
});
