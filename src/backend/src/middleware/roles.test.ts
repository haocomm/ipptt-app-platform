import { Request, Response, NextFunction } from 'express';
import { requireRole } from './roles';

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
};

const mockNext: NextFunction = jest.fn();

describe('requireRole middleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should return 401 if no user on request', () => {
    const req = {} as Request;
    const res = mockRes();

    requireRole('admin')(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 403 if user role does not match', () => {
    const req = { jwtPayload: { id: '1', email: 'a@b.com', role: 'user' } } as any;
    const res = mockRes();

    requireRole('admin')(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should call next if user has required role', () => {
    const req = { jwtPayload: { id: '1', email: 'a@b.com', role: 'admin' } } as any;
    const res = mockRes();

    requireRole('admin')(req, res, mockNext);

    expect(mockNext).toHaveBeenCalled();
  });

  it('should accept multiple roles', () => {
    const req = { jwtPayload: { id: '1', email: 'a@b.com', role: 'user' } } as any;
    const res = mockRes();

    requireRole('admin', 'user')(req, res, mockNext);

    expect(mockNext).toHaveBeenCalled();
  });
});
