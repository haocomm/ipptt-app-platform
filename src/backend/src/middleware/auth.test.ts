import { Request, Response, NextFunction } from 'express';
import { authenticate } from './auth';
import { generateAccessToken } from '../utils/jwt';

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
};

const mockNext: NextFunction = jest.fn();

describe('authenticate middleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should return 401 if no Authorization header', () => {
    const req = { headers: {} } as Request;
    const res = mockRes();

    authenticate(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 401 if Authorization header is not Bearer', () => {
    const req = { headers: { authorization: 'Basic abc123' } } as Request;
    const res = mockRes();

    authenticate(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 401 for invalid token', () => {
    const req = { headers: { authorization: 'Bearer invalid-token' } } as Request;
    const res = mockRes();

    authenticate(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should attach user and call next for valid token', () => {
    const payload = { id: '123', email: 'test@test.com', role: 'admin' };
    const token = generateAccessToken(payload);
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const res = mockRes();

    authenticate(req, res, mockNext);

    expect(mockNext).toHaveBeenCalled();
    expect(req.jwtPayload).toMatchObject(payload);
  });
});
