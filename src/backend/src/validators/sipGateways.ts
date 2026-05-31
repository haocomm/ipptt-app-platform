import { z } from 'zod';

const sipConfigSchema = z.object({
  host: z.string().min(1, 'SIP host is required'),
  port: z.number().int().min(1).max(65535).default(5060),
  externalPort: z.number().int().min(1).max(65535).default(5060),
  user: z.string().min(1, 'SIP user is required'),
  password: z.string().min(1, 'SIP password is required'),
  validUriExpression: z.string().default('*@*'),
  frameLength: z.number().int().refine((v) => [10, 20, 40, 60].includes(v), {
    message: 'frameLength must be 10, 20, 40, or 60',
  }).default(40),
  maxCalls: z.number().int().min(1).max(32).default(1),
});

const mumbleConfigSchema = z.object({
  host: z.string().min(1, 'Mumble host is required'),
  port: z.number().int().min(1).max(65535).default(64738),
  user: z.string().min(1, 'Mumble user is required'),
  password: z.string().default(''),
  channelNameExpression: z.string().min(1, 'Channel name is required'),
  autodeaf: z.boolean().default(true),
  opusEncoderBitrate: z.number().int().min(6000).max(128000).default(16000),
});

const appConfigSchema = z.object({
  channel: z.string().min(1, 'Channel is required'),
  pin: z.string().min(1).default('9999'),
});

export const createSipGatewaySchema = z.object({
  name: z.string().min(1, 'Gateway name is required').max(100),
  enabled: z.boolean().default(true),
  sip: sipConfigSchema,
  mumble: mumbleConfigSchema,
  app: appConfigSchema,
});

export const updateSipGatewaySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  enabled: z.boolean().optional(),
  sip: sipConfigSchema.partial().optional(),
  mumble: mumbleConfigSchema.partial().optional(),
  app: appConfigSchema.partial().optional(),
});

export const sipGatewayIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid gateway ID'),
});
