import { Request, Response, NextFunction } from 'express';
import { requireApproved } from './requireApproved';
import { Manager } from '../models/Manager';

jest.mock('../models/Manager');

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
};

const mockNext: NextFunction = jest.fn();

const mockFindById = (result: any) => {
  const chain = {
    select: jest.fn().mockReturnValue({
      lean: jest.fn().mockResolvedValue(result),
    }),
  };
  (Manager.findById as jest.Mock).mockReturnValue(chain);
};

describe('requireApproved middleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should return 401 when no jwtPayload', async () => {
    const req = {} as Request;
    const res = mockRes();

    await requireApproved(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 401 when manager not found', async () => {
    const req = { jwtPayload: { id: '123', email: 'a@b.com', role: 'admin' } } as any;
    const res = mockRes();
    mockFindById(null);

    await requireApproved(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'NOT_FOUND' }),
      })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 403 PENDING_APPROVAL when status is pending', async () => {
    const req = { jwtPayload: { id: '123', email: 'a@b.com', role: 'admin' } } as any;
    const res = mockRes();
    mockFindById({ status: 'pending' });

    await requireApproved(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'PENDING_APPROVAL' }),
      })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should return 403 ACCOUNT_REJECTED when status is rejected', async () => {
    const req = { jwtPayload: { id: '123', email: 'a@b.com', role: 'admin' } } as any;
    const res = mockRes();
    mockFindById({ status: 'rejected' });

    await requireApproved(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: 'ACCOUNT_REJECTED' }),
      })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should call next() when status is approved', async () => {
    const req = { jwtPayload: { id: '123', email: 'a@b.com', role: 'admin' } } as any;
    const res = mockRes();
    mockFindById({ status: 'approved' });

    await requireApproved(req, res, mockNext);

    expect(mockNext).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});
