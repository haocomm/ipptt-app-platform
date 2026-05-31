import { createCctvSchema, updateCctvSchema, cctvIdParamSchema, importCctvSchema } from './cctvs';

describe('CCTV Validators', () => {
  const validCctv = {
    cctvId: 'CAM-001', name: 'Front Gate', lat: 13.7563, lng: 100.5018,
    streamUrl: 'https://stream.example.com/cam1', source: 'pattaya-ioc',
  };

  describe('createCctvSchema', () => {
    it('accepts valid CCTV', () => {
      expect(createCctvSchema.safeParse(validCctv).success).toBe(true);
    });

    it('rejects lat > 90', () => {
      expect(createCctvSchema.safeParse({ ...validCctv, lat: 91 }).success).toBe(false);
    });

    it('rejects lng < -180', () => {
      expect(createCctvSchema.safeParse({ ...validCctv, lng: -181 }).success).toBe(false);
    });

    it('rejects invalid streamUrl', () => {
      expect(createCctvSchema.safeParse({ ...validCctv, streamUrl: 'not-url' }).success).toBe(false);
    });
  });

  describe('updateCctvSchema', () => {
    it('accepts partial update', () => {
      expect(updateCctvSchema.safeParse({ name: 'Updated' }).success).toBe(true);
    });
  });

  describe('importCctvSchema', () => {
    it('accepts import with url', () => {
      expect(importCctvSchema.safeParse({ source: 'test', url: 'https://example.com/data.csv' }).success).toBe(true);
    });

    it('accepts import with csv', () => {
      expect(importCctvSchema.safeParse({ source: 'test', csv: 'id,name\n1,cam1' }).success).toBe(true);
    });

    it('rejects when neither url nor csv', () => {
      expect(importCctvSchema.safeParse({ source: 'test' }).success).toBe(false);
    });
  });

  describe('cctvIdParamSchema', () => {
    it('accepts non-empty string', () => {
      expect(cctvIdParamSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success).toBe(true);
    });
  });
});
