import { createChannelSchema, updateChannelSchema, channelIdParamSchema } from './channels';

describe('Channel Validators', () => {
  describe('createChannelSchema', () => {
    it('accepts valid channel', () => {
      expect(createChannelSchema.safeParse({ name: 'General' }).success).toBe(true);
    });

    it('rejects empty name', () => {
      expect(createChannelSchema.safeParse({ name: '' }).success).toBe(false);
    });

    it('accepts optional parentId', () => {
      expect(createChannelSchema.safeParse({ name: 'Sub', parentId: 1 }).success).toBe(true);
    });
  });

  describe('updateChannelSchema', () => {
    it('accepts position update', () => {
      expect(updateChannelSchema.safeParse({ position: 5 }).success).toBe(true);
    });

    it('rejects negative position', () => {
      expect(updateChannelSchema.safeParse({ position: -1 }).success).toBe(false);
    });
  });

  describe('channelIdParamSchema', () => {
    it('transforms numeric string to number', () => {
      const result = channelIdParamSchema.safeParse({ id: '42' });
      expect(result.success).toBe(true);
      if (result.success) expect(result.data.id).toBe(42);
    });

    it('rejects non-numeric id', () => {
      expect(channelIdParamSchema.safeParse({ id: 'abc' }).success).toBe(false);
    });
  });
});
