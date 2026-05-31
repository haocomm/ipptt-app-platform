import { z } from 'zod';

export const createServerSchema = z.object({
  name: z.string().min(1).max(100),
  port: z.number().int().min(1024).max(65535).optional(),
  maxUsers: z.number().int().min(1).max(1000).optional(),
  password: z.string().max(100).optional(),
  welcomeText: z.string().max(2000).optional(),
});

export const serverIdParamSchema = z.object({
  serverId: z.string().regex(/^\d+$/, 'Server ID must be a number'),
});

export const updateServerConfSchema = z.object({
  maxUsers: z.number().int().min(1).max(1000).optional(),
  bandwidth: z.number().int().min(8000).max(320000).optional(),
  welcomeMessage: z.string().max(2000).optional(),
  password: z.string().max(100).optional(),
}).refine(data => Object.keys(data).length > 0, { message: 'At least one field required' });
