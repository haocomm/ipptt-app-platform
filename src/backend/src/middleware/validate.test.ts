import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from './validate';

const mockRes = () => {
  const res: Partial<Response> = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as Response;
};

const mockNext: NextFunction = jest.fn();

const testSchema = z.object({ name: z.string() });

describe('validate middleware', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should call next() when body is valid', () => {
    const req = { body: { name: 'Alice' } } as any;
    const res = mockRes();

    validate(testSchema)(req, res, mockNext);

    expect(mockNext).toHaveBeenCalledWith();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('should return 400 VALIDATION_ERROR when body is invalid with field details', () => {
    const req = { body: { name: 123 } } as any;
    const res = mockRes();

    validate(testSchema)(req, res, mockNext);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
          details: expect.arrayContaining([
            expect.objectContaining({ field: 'name', message: expect.any(String) }),
          ]),
        }),
      })
    );
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should validate query when target is query', () => {
    const req = { query: { name: 'Bob' } } as any;
    const res = mockRes();

    validate(testSchema, 'query')(req, res, mockNext);

    expect(mockNext).toHaveBeenCalledWith();
    expect(req.query).toEqual({ name: 'Bob' });
  });

  it('should validate params when target is params', () => {
    const req = { params: { name: 'Charlie' } } as any;
    const res = mockRes();

    validate(testSchema, 'params')(req, res, mockNext);

    expect(mockNext).toHaveBeenCalledWith();
    expect(req.params).toEqual({ name: 'Charlie' });
  });

  it('should replace req[target] with parsed value', () => {
    const strictSchema = z.object({ name: z.string() }).strict();
    const req = { body: { name: 'Alice', extra: 'field' } } as any;
    const res = mockRes();

    // strict schema will reject extra fields, so use a stripping schema instead
    const stripSchema = z.object({ name: z.string() });
    const reqStrip = { body: { name: 'Alice', extra: 'field' } } as any;
    const resStrip = mockRes();

    validate(stripSchema)(reqStrip, resStrip, mockNext);

    expect(mockNext).toHaveBeenCalled();
    expect(reqStrip.body).toEqual({ name: 'Alice' });
  });

  it('should call next(error) for non-Zod errors', () => {
    const badSchema = {
      parse: () => { throw new Error('unexpected'); },
    } as any;
    const req = { body: {} } as any;
    const res = mockRes();

    validate(badSchema)(req, res, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    expect(res.status).not.toHaveBeenCalled();
  });
});
