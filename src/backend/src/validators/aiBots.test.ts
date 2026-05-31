import { createAiBotSchema, updateAiBotSchema, aiBotIdParamSchema } from './aiBots';

describe('AI Bot Validators', () => {
  describe('createAiBotSchema', () => {
    it('accepts valid bot', () => {
      expect(createAiBotSchema.safeParse({ name: 'Bot-1', geminiApiKey: 'key123' }).success).toBe(true);
    });

    it('rejects missing geminiApiKey', () => {
      expect(createAiBotSchema.safeParse({ name: 'Bot-1' }).success).toBe(false);
    });

    it('rejects port out of range', () => {
      expect(createAiBotSchema.safeParse({ name: 'Bot-1', geminiApiKey: 'k', mumblePort: 70000 }).success).toBe(false);
    });

    it('rejects botPrompt over 2000 chars', () => {
      expect(createAiBotSchema.safeParse({ name: 'Bot-1', geminiApiKey: 'k', botPrompt: 'x'.repeat(2001) }).success).toBe(false);
    });
  });

  describe('updateAiBotSchema', () => {
    it('accepts partial update', () => {
      expect(updateAiBotSchema.safeParse({ name: 'Updated' }).success).toBe(true);
    });

    it('accepts enabled toggle', () => {
      expect(updateAiBotSchema.safeParse({ enabled: false }).success).toBe(true);
    });
  });

  describe('aiBotIdParamSchema', () => {
    it('accepts valid ObjectId', () => {
      expect(aiBotIdParamSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success).toBe(true);
    });

    it('rejects invalid id', () => {
      expect(aiBotIdParamSchema.safeParse({ id: 'bad' }).success).toBe(false);
    });
  });
});
