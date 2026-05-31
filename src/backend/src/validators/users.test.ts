import { createUserSchema, updateUserSchema, userIdParamSchema, kickUserSchema } from './users';

describe('User Validators', () => {
  describe('createUserSchema', () => {
    it('accepts name only', () => {
      expect(createUserSchema.safeParse({ name: 'TestUser' }).success).toBe(true);
    });

    it('rejects password shorter than 4', () => {
      expect(createUserSchema.safeParse({ name: 'U', password: '123' }).success).toBe(false);
    });

    it('accepts valid email', () => {
      expect(createUserSchema.safeParse({ name: 'U', email: 'a@b.com' }).success).toBe(true);
    });
  });

  describe('updateUserSchema', () => {
    it('accepts partial update', () => {
      expect(updateUserSchema.safeParse({ name: 'New' }).success).toBe(true);
    });
  });

  describe('userIdParamSchema', () => {
    it('transforms string to number', () => {
      const result = userIdParamSchema.safeParse({ id: '10' });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.id).toBe(10);
    });

    it('rejects non-numeric', () => {
      expect(userIdParamSchema.safeParse({ id: 'abc' }).success).toBe(false);
    });
  });

  describe('kickUserSchema', () => {
    it('accepts with reason', () => {
      expect(kickUserSchema.safeParse({ reason: 'AFK' }).success).toBe(true);
    });

    it('accepts without reason', () => {
      expect(kickUserSchema.safeParse({}).success).toBe(true);
    });
  });
});
