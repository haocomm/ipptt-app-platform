import { z } from 'zod';

export const createCctvSchema = z.object({
  cctvId: z.string().min(1),
  name: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  streamUrl: z.string().url(),
  status: z.enum(['online', 'offline', 'unknown']).optional(),
  source: z.string().min(1),
  tags: z.array(z.string()).optional(),
});

export const updateCctvSchema = createCctvSchema.partial();

export const cctvIdParamSchema = z.object({
  id: z.string().min(1),
});

export const importCctvSchema = z.object({
  source: z.string().min(1),
  url: z.string().url().optional(),
  csv: z.string().optional(),
}).refine((data) => data.url || data.csv, {
  message: 'Either url or csv must be provided',
});
