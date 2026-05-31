import { z } from 'zod';

export const createUserSchema = z.object({
  name: z.string().min(1, 'User name is required').max(100),
  email: z.string().email().optional(),
  password: z.string().min(4).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
});

export const userIdParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'User ID must be a number').transform(Number),
});

export const kickUserSchema = z.object({
  reason: z.string().max(200).optional(),
});
