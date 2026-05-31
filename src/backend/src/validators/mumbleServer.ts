import { z } from 'zod';

export const updateServerConfigSchema = z.object({
  maxUsers: z.number().int().min(1).max(10000).optional(),
  bandwidth: z.number().int().min(8000).max(320000).optional(),
  welcomeMessage: z.string().max(2000).optional(),
});
