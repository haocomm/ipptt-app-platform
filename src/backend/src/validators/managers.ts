import { z } from 'zod';

export const createManagerSchema = z.object({
  email: z.string().email('Valid email is required'),
  name: z.string().min(1, 'Name is required').max(100),
  role: z.enum(['admin', 'user']).optional().default('user'),
  oauthProvider: z.enum(['google', 'azure', 'line']),
  oauthId: z.string().min(1, 'OAuth ID is required'),
});

export const updateManagerSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  role: z.enum(['admin', 'user']).optional(),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});

export const managerIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid manager ID'),
});
