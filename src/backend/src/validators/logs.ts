import { z } from 'zod';

export const logQuerySchema = z.object({
  eventType: z.string().optional(),
  actorId: z.string().optional(),
  targetType: z.string().optional(),
  dateFrom: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  dateTo: z.string().datetime({ offset: true }).optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().positive()).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
  search: z.string().max(200).optional(),
});

export const logRetentionSchema = z.object({
  retentionDays: z.number().int().min(1).max(3650),
});
