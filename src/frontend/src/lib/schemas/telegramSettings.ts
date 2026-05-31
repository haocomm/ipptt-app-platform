import { z } from "zod";

/**
 * TG-02: Format validation for Telegram bot token and chat ID.
 * Bot token format: NNNNNN:ABC-defGHIjklMNOpqrsTUVwxyzabc...
 * Chat ID format: numeric string, may start with "-" for group chats.
 *
 * IMPORTANT: No .min(1) constraint. Empty strings are intentionally valid
 * to support TG-01 clear/disable flow (clearing both fields disables Telegram).
 * The backend PUT schema (Phase 16 Plan 01) also accepts empty strings.
 * Uses .refine() instead of .regex() so that empty strings pass through
 * while non-empty strings must match the format regex.
 */
export const telegramFormSchema = z.object({
  botToken: z
    .string()
    .refine(
      (val) => val === "" || /^\d+:[\w-]{35,}$/.test(val),
      "Invalid token format (expected: 123456:ABC-def...)",
    ),
  chatId: z
    .string()
    .refine(
      (val) => val === "" || /^-?\d+$/.test(val),
      "Chat ID must be a numeric string (e.g., -1001234567890)",
    ),
  isEnabled: z.boolean(),
});

export type TelegramFormValues = z.infer<typeof telegramFormSchema>;
