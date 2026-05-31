import { z } from 'zod';

export const createChannelSchema = z.object({
  name: z.string().min(1, 'Channel name is required').max(100),
  description: z.string().max(500).optional(),
  parentId: z.number().int().optional(),
});

export const updateChannelSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  position: z.number().int().min(0).optional(),
});

export const channelIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Channel ID must be a number').transform(Number),
});
