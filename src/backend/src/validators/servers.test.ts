import { createServerSchema, serverIdParamSchema, updateServerConfSchema } from './servers';

describe('Server Validators', () => {
  describe('createServerSchema', () => {
    it('accepts valid server', () => {
      expect(createServerSchema.safeParse({ name: 'Main Server' }).success).toBe(true);
    });

    it('rejects port below 1024', () => {
      expect(createServerSchema.safeParse({ name: 'S', port: 80 }).success).toBe(false);
    });

    it('rejects port above 65535', () => {
      expect(createServerSchema.safeParse({ name: 'S', port: 70000 }).success).toBe(false);
    });

    it('accepts valid port', () => {
      expect(createServerSchema.safeParse({ name: 'S', port: 64738 }).success).toBe(true);
    });
  });

  describe('serverIdParamSchema', () => {
    it('accepts numeric string', () => {
      expect(serverIdParamSchema.safeParse({ serverId: '1' }).success).toBe(true);
    });

    it('rejects non-numeric', () => {
      expect(serverIdParamSchema.safeParse({ serverId: 'abc' }).success).toBe(false);
    });
  });

  describe('updateServerConfSchema', () => {
    it('accepts valid update with one field', () => {
      expect(updateServerConfSchema.safeParse({ maxUsers: 100 }).success).toBe(true);
    });

    it('rejects empty update (refine)', () => {
      expect(updateServerConfSchema.safeParse({}).success).toBe(false);
    });

    it('rejects bandwidth out of range', () => {
      expect(updateServerConfSchema.safeParse({ bandwidth: 500000 }).success).toBe(false);
    });
  });
});
