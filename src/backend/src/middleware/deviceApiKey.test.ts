import { Request, Response, NextFunction } from 'express';
import { authenticateDeviceApiKey } from './deviceApiKey';
import { Device } from '../models/Device';

jest.mock('../models/Device');

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
};

const mockNext: NextFunction = jest.fn();

const mockDevice = (overrides: any = {}) => ({
  macAddress: null as string | null,
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe('authenticateDeviceApiKey middleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should return 401 when no key query param', async () => {
    const req = { query: {}, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'API_KEY_REQUIRED' }),
      })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 403 when device not found', async () => {
    const req = { query: { key: 'some-key' }, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();
    (Device.findOne as jest.Mock).mockResolvedValue(null);

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'INVALID_API_KEY' }),
      })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should call next() when valid apiKey matches', async () => {
    const device = mockDevice();
    const req = { query: { key: 'valid-key' }, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();
    (Device.findOne as jest.Mock).mockResolvedValue(device);

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(Device.findOne).toHaveBeenCalledWith({ apiKey: 'valid-key', _id: 'dev1' });
    expect(mockNext).toHaveBeenCalled();
  });

  it('should parse MAC from key=apiKey/d83add38e579.xml format', async () => {
    const device = mockDevice({ macAddress: null });
    const req = { query: { key: 'mykey/d83add38e579.xml' }, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();
    (Device.findOne as jest.Mock).mockResolvedValue(device);

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(Device.findOne).toHaveBeenCalledWith({ apiKey: 'mykey', _id: 'dev1' });
    expect(device.macAddress).toBe('D8:3A:DD:38:E5:79');
    expect(device.save).toHaveBeenCalled();
    expect(mockNext).toHaveBeenCalled();
  });

  it('should format 12-char hex to colon-separated uppercase', async () => {
    const device = mockDevice({ macAddress: null });
    const req = { query: { key: 'k/aabbccddeeff.xml' }, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();
    (Device.findOne as jest.Mock).mockResolvedValue(device);

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(device.macAddress).toBe('AA:BB:CC:DD:EE:FF');
    expect(device.save).toHaveBeenCalled();
  });

  it('should save MAC when different from device current MAC', async () => {
    const device = mockDevice({ macAddress: 'OLD:MA:CA:DD:RE:SS' });
    const req = { query: { key: 'k/d83add38e579.xml' }, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();
    (Device.findOne as jest.Mock).mockResolvedValue(device);

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(device.macAddress).toBe('D8:3A:DD:38:E5:79');
    expect(device.save).toHaveBeenCalled();
  });

  it('should not save MAC when it matches device current MAC', async () => {
    const device = mockDevice({ macAddress: 'd83add38e579' });
    const req = { query: { key: 'k/d83add38e579.xml' }, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();
    (Device.findOne as jest.Mock).mockResolvedValue(device);

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(device.save).not.toHaveBeenCalled();
    expect(mockNext).toHaveBeenCalled();
  });

  it('should handle plain apiKey without MAC', async () => {
    const device = mockDevice();
    const req = { query: { key: 'plain-key' }, params: { deviceId: 'dev1' } } as any;
    const res = mockRes();
    (Device.findOne as jest.Mock).mockResolvedValue(device);

    await authenticateDeviceApiKey(req, res, mockNext);

    expect(device.save).not.toHaveBeenCalled();
    expect(mockNext).toHaveBeenCalled();
  });
});
