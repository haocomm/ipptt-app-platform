import { logQuerySchema, logRetentionSchema } from '../validators/logs';

describe('Log Validators', () => {
  describe('logQuerySchema', () => {
    it('should accept empty query', () => {
      const result = logQuerySchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('should accept valid query params', () => {
      const result = logQuerySchema.safeParse({
        eventType: 'auth.login',
        page: '1',
        limit: '50',
        search: 'test',
      });
      expect(result.success).toBe(true);
    });

    it('should reject invalid page', () => {
      const result = logQuerySchema.safeParse({ page: 'abc' });
      expect(result.success).toBe(false);
    });

    it('should reject limit over 100', () => {
      const result = logQuerySchema.safeParse({ limit: '200' });
      expect(result.success).toBe(false);
    });

    it('should accept date range', () => {
      const result = logQuerySchema.safeParse({
        dateFrom: '2024-01-01',
        dateTo: '2024-12-31',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('logRetentionSchema', () => {
    it('should accept valid retention days', () => {
      const result = logRetentionSchema.safeParse({ retentionDays: 30 });
      expect(result.success).toBe(true);
    });

    it('should reject zero days', () => {
      const result = logRetentionSchema.safeParse({ retentionDays: 0 });
      expect(result.success).toBe(false);
    });

    it('should reject over 3650 days', () => {
      const result = logRetentionSchema.safeParse({ retentionDays: 5000 });
      expect(result.success).toBe(false);
    });
  });
});
