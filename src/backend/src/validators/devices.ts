import { z } from 'zod';

export const createDeviceSchema = z.object({
  name: z.string().min(1, 'Device name is required').max(100),
  ipAddress: z.string().ip().optional(),
  macAddress: z.string().regex(/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/, 'Invalid MAC address').optional(),
  deviceType: z.string().max(50).optional().default('talkkonnect'),
  traccarId: z.number().int().optional(),
});

export const updateDeviceSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  ipAddress: z.string().ip().optional(),
  macAddress: z.string().regex(/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/, 'Invalid MAC address').optional(),
  deviceType: z.string().max(50).optional(),
  traccarId: z.number().int().optional(),
});

export const deviceIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid device ID'),
});
