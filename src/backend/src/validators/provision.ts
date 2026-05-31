import { z } from 'zod';

export const createTemplateSchema = z.object({
  name: z.string().min(1, 'Template name is required').max(200),
  templateXml: z.string().min(1, 'Template XML is required'),
  variables: z.record(z.string()).optional().default({}),
});

export const updateTemplateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  templateXml: z.string().min(1).optional(),
  variables: z.record(z.string()).optional(),
});

export const assignTemplateSchema = z.object({
  templateId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid template ID'),
  variableOverrides: z.record(z.string()).optional().default({}),
});

export const deviceIdParamSchema = z.object({
  deviceId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid device ID'),
});

export const templateIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid template ID'),
});

export const rollbackParamSchema = z.object({
  deviceId: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid device ID'),
  version: z.string().regex(/^\d+$/, 'Version must be a number').transform(Number),
});
