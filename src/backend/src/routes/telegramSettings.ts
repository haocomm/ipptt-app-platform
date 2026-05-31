import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/roles';
import { validate } from '../middleware/validate';
import { telegramService } from '../services/TelegramService';
import { TelegramConfig } from '../models/TelegramConfig';
import { encrypt, decrypt } from '../utils/encryption';
import { logger } from '../utils/logger';
import { z } from 'zod';

const router: ReturnType<typeof Router> = Router();

function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 4) return '****';
  return '*'.repeat(value.length - 4) + value.slice(-4);
}

// GET /api/settings/telegram — Return masked config status
router.get('/', authenticate, requireRole('admin'), async (_req: Request, res: Response) => {
  try {
    const config = await TelegramConfig.findOne().lean();
    const configured = await telegramService.isConfigured();

    if (!config) {
      res.json({
        success: true,
        data: {
          configured,
          lastFour: null,
          isEnabled: true,
          hasChatId: false,
        },
      });
      return;
    }

    let lastFour: string | null = null;
    try {
      const decrypted = decrypt(config.botToken, config.iv);
      lastFour = decrypted.length > 4 ? '...' + decrypted.slice(-4) : '****';
    } catch {
      lastFour = null;
    }

    res.json({
      success: true,
      data: {
        configured,
        lastFour,
        isEnabled: config.isEnabled,
        hasChatId: !!config.chatId,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Failed to read Telegram configuration', code: 'CONFIG_READ_ERROR' },
    });
  }
});

// PU T /api/settings/telegram — Upsert config with encryption + cache invalidation
const telegramSettingsSchema = z.object({
  botToken: z.string(),
  chatId: z.string(),
  isEnabled: z.boolean().optional().default(true),
});

router.put(
  '/',
  authenticate,
  requireRole('admin'),
  validate(telegramSettingsSchema),
  async (req: Request, res: Response) => {
    try {
      const { botToken, chatId, isEnabled } = req.body;

      const { encryptedData, iv } = encrypt(botToken);

      await TelegramConfig.findOneAndUpdate(
        {},
        {
          $set: {
            botToken: encryptedData,
            chatId,
            iv,
            isEnabled,
            updatedBy: req.jwtPayload!.id,
          },
        },
        { upsert: true },
      );

      // CRITICAL per TG-04: invalidate cache so next sendMessage() reads fresh credentials
      telegramService.invalidateCache();

      res.json({
        success: true,
        data: {
          configured: !!botToken && !!chatId,
          lastFour: maskSecret(botToken),
          isEnabled,
          hasChatId: !!chatId,
          message: 'Telegram configuration saved. New credentials active immediately.',
        },
      });
    } catch (error) {
      logger.error('Failed to save Telegram configuration', { error: (error as Error).message });
      res.status(500).json({
        success: false,
        error: { message: 'Failed to save configuration', code: 'CONFIG_SAVE_ERROR' },
      });
    }
  },
);

// POST /api/settings/telegram/test — Test credentials without saving
const telegramTestSchema = z.object({
  botToken: z.string().min(1, 'Bot token is required'),
  chatId: z.string().min(1, 'Chat ID is required'),
});

router.post(
  '/test',
  authenticate,
  requireRole('admin'),
  validate(telegramTestSchema),
  async (req: Request, res: Response) => {
    try {
      const { botToken, chatId } = req.body;
      const result = await telegramService.sendTestMessage(botToken, chatId);

      if (result.success) {
        res.json({
          success: true,
          data: { message: 'Test message sent successfully. Check your Telegram.' },
        });
      } else {
        res.status(400).json({
          success: false,
          error: {
            message: result.error || 'Failed to send test message. Check your bot token and chat ID.',
            code: 'TEST_FAILED',
          },
        });
      }
    } catch (error) {
      res.status(500).json({
        success: false,
        error: { message: 'Test failed unexpectedly', code: 'TEST_ERROR' },
      });
    }
  },
);

export default router;
