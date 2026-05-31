import { createManagerSchema, updateManagerSchema, managerIdParamSchema } from './managers';

describe('Manager Validators', () => {
  describe('createManagerSchema', () => {
    it('accepts valid manager', () => {
      const result = createManagerSchema.safeParse({
        email: 'test@example.com', name: 'Test', oauthProvider: 'google', oauthId: '123',
      });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.role).toBe('user');
    });

    it('rejects invalid email', () => {
      expect(createManagerSchema.safeParse({
        email: 'not-email', name: 'Test', oauthProvider: 'google', oauthId: '123',
      }).success).toBe(false);
    });

    it('rejects invalid oauth provider', () => {
      expect(createManagerSchema.safeParse({
        email: 'a@b.com', name: 'Test', oauthProvider: 'github', oauthId: '123',
      }).success).toBe(false);
    });
  });

  describe('updateManagerSchema', () => {
    it('accepts role update', () => {
      expect(updateManagerSchema.safeParse({ role: 'admin' }).success).toBe(true);
    });

    it('accepts status update', () => {
      expect(updateManagerSchema.safeParse({ status: 'approved' }).success).toBe(true);
    });

    it('rejects invalid status', () => {
      expect(updateManagerSchema.safeParse({ status: 'banned' }).success).toBe(false);
    });
  });

  describe('managerIdParamSchema', () => {
    it('accepts valid ObjectId', () => {
      expect(managerIdParamSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success).toBe(true);
    });

    it('rejects invalid id', () => {
      expect(managerIdParamSchema.safeParse({ id: 'bad' }).success).toBe(false);
    });
  });
});
