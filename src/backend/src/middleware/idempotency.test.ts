import { Request, Response, NextFunction } from 'express';
import { idempotencyMiddleware } from './idempotency';
import { IdempotencyRecord } from '../models/IdempotencyRecord';

jest.mock('../models/IdempotencyRecord', () => ({
  IdempotencyRecord: {
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
  },
}));

jest.mock('../utils/logger', () => ({
  logger: { warn: jest.fn() },
}));

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
};

describe('idempotencyMiddleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('passes through when no Idempotency-Key header', () => {
    const req = { headers: {}, body: {} } as Request;
    const res = mockRes();
    const next: NextFunction = jest.fn();

    idempotencyMiddleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(IdempotencyRecord.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('returns 409 when same key but different body', async () => {
    const req = {
      headers: { 'idempotency-key': 'test-key-123' },
      body: { name: 'test' },
      jwtPayload: { id: 'manager-1' },
    } as unknown as Request;
    const res = mockRes();
    const next: NextFunction = jest.fn();

    (IdempotencyRecord.findOneAndUpdate as jest.Mock).mockResolvedValue({
      key: 'test-key-123',
      bodyHash: 'different-hash',
      managerId: 'manager-1',
      statusCode: 201,
      responseBody: { success: true },
    });

    idempotencyMiddleware(req, res, next);

    // Wait for promise resolution
    await new Promise((r) => setTimeout(r, 10));

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'IDEMPOTENCY_CONFLICT' }),
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });

  it('returns cached response when body hash matches', async () => {
    const req = {
      headers: { 'idempotency-key': 'test-key-456' },
      body: { name: 'test' },
      jwtPayload: { id: 'manager-1' },
    } as unknown as Request;
    const res = mockRes();
    const next: NextFunction = jest.fn();

    const bodyHash = require('crypto')
      .createHash('sha256')
      .update(JSON.stringify(req.body))
      .digest('hex');

    (IdempotencyRecord.findOneAndUpdate as jest.Mock).mockResolvedValue({
      key: 'test-key-456',
      bodyHash,
      managerId: 'manager-1',
      statusCode: 201,
      responseBody: { success: true, data: { id: '1' } },
    });

    idempotencyMiddleware(req, res, next);

    await new Promise((r) => setTimeout(r, 10));

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { id: '1' } });
    expect(next).not.toHaveBeenCalled();
  });

  it('caches response on first request via res.json override', async () => {
    const req = {
      headers: { 'idempotency-key': 'test-key-new' },
      body: { name: 'new-device' },
      jwtPayload: { id: 'manager-1' },
    } as unknown as Request;
    const res = mockRes();
    const next: NextFunction = jest.fn();

    (IdempotencyRecord.findOneAndUpdate as jest.Mock).mockResolvedValue({
      key: 'test-key-new',
      bodyHash: 'some-hash',
      managerId: 'manager-1',
      statusCode: null, // new record
      responseBody: null,
    });
    (IdempotencyRecord.updateOne as jest.Mock).mockResolvedValue({});

    idempotencyMiddleware(req, res, next);

    await new Promise((r) => setTimeout(r, 10));

    expect(next).toHaveBeenCalled();

    // Simulate handler calling res.json
    res.json({ success: true, data: { id: '42' } });

    expect(IdempotencyRecord.updateOne).toHaveBeenCalledWith(
      { key: 'test-key-new' },
      expect.objectContaining({
        $set: expect.objectContaining({ responseBody: expect.any(Object) }),
      }),
    );
  });
});
