import { Request, Response, NextFunction } from 'express';
import { errorHandler } from './errorHandler';
import { logger } from '../utils/logger';

jest.mock('../utils/logger', () => ({
  logger: {
    error: jest.fn(),
  },
}));

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
};

const mockNext: NextFunction = jest.fn();

describe('errorHandler middleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should return 500 with INTERNAL_ERROR', () => {
    const err = new Error('something broke');
    const req = {} as Request;
    const res = mockRes();

    errorHandler(err, req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: { message: 'Internal server error', code: 'INTERNAL_ERROR' },
    });
  });

  it('should log the error', () => {
    const err = new Error('db connection lost');
    const req = {} as Request;
    const res = mockRes();

    errorHandler(err, req, res, mockNext);

    expect(logger.error).toHaveBeenCalledWith('Unhandled error:', err);
  });

  it('should not include error details in response', () => {
    const err = new Error('secret internal detail');
    const req = {} as Request;
    const res = mockRes();

    errorHandler(err, req, res, mockNext);

    const jsonCall = (res.json as jest.Mock).mock.calls[0][0];
    expect(JSON.stringify(jsonCall)).not.toContain('secret internal detail');
  });
});
