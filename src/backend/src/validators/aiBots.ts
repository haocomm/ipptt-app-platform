import { z } from 'zod';

export const createAiBotSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  mumbleHost: z.string().max(255).optional(),
  mumblePort: z.number().int().min(1).max(65535).optional(),
  mumbleUser: z.string().max(100).optional(),
  mumblePassword: z.string().max(255).optional(),
  mumbleChannel: z.string().max(255).optional(),
  geminiApiKey: z.string().min(1, 'Gemini API key is required'),
  botPrompt: z.string().max(2000).optional(),
  sttLanguage: z.string().max(10).optional(),
  ttsLanguage: z.string().max(10).optional(),
});

export const updateAiBotSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  enabled: z.boolean().optional(),
  mumbleHost: z.string().max(255).optional(),
  mumblePort: z.number().int().min(1).max(65535).optional(),
  mumbleUser: z.string().max(100).optional(),
  mumblePassword: z.string().max(255).optional(),
  mumbleChannel: z.string().max(255).optional(),
  geminiApiKey: z.string().min(1).optional(),
  botPrompt: z.string().max(2000).optional(),
  sttLanguage: z.string().max(10).optional(),
  ttsLanguage: z.string().max(10).optional(),
});

export const aiBotIdParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid bot ID'),
});
