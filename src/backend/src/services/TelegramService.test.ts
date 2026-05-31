jest.mock('axios');
jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../models/TelegramConfig', () => ({
  TelegramConfig: {
    findOne: jest.fn().mockReturnValue({ lean: jest.fn() }),
  },
}));
jest.mock('../utils/encryption', () => ({
  decrypt: jest.fn().mockImplementation((data: string, _iv: string) => `decrypted-${data}`),
}));

// Must mock config before importing TelegramService
jest.mock('../config', () => ({
  config: {
    telegram: { botToken: 'test-bot-token', chatId: 'test-chat-id' },
  },
}));

import axios from 'axios';
import { TelegramConfig } from '../models/TelegramConfig';
import { decrypt } from '../utils/encryption';
import { logger } from '../utils/logger';

const { telegramService } = require('./TelegramService');

describe('TelegramService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Re-inject spy into the service's cache to ensure clean state per test.
    // The singleton maintains state across tests, so we invalidate cache.
    telegramService.invalidateCache();
    // Restore mock implementations cleared by jest.clearAllMocks
    (TelegramConfig.findOne as jest.Mock).mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });
    (decrypt as jest.Mock).mockImplementation((data: string, _iv: string) => `decrypted-${data}`);
    // Re-apply config mock values (jest.clearAllMocks may affect mock module properties)
    const configModule = require('../config');
    configModule.config.telegram.botToken = 'test-bot-token';
    configModule.config.telegram.chatId = 'test-chat-id';
  });

  describe('isConfigured', () => {
    it('returns true when botToken and chatId are set from env fallback', async () => {
      expect(await telegramService.isConfigured()).toBe(true);
    });

    it('returns false when both DB and env are empty', async () => {
      // Temporarily override config mock for this test
      const mockConfig = require('../config');
      mockConfig.config.telegram.botToken = '';
      mockConfig.config.telegram.chatId = '';

      // Re-inject to pick up new config
      telegramService.invalidateCache();

      expect(await telegramService.isConfigured()).toBe(false);
    });
  });

  describe('sendMessage', () => {
    it('sends message via Telegram API', async () => {
      (axios.post as jest.Mock).mockResolvedValue({ data: { ok: true } });

      await telegramService.sendMessage('Hello');

      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('test-bot-token/sendMessage'),
        expect.objectContaining({ text: 'Hello', chat_id: 'test-chat-id' }),
        expect.any(Object),
      );
    });

    it('handles API error gracefully', async () => {
      (axios.post as jest.Mock).mockRejectedValue(new Error('Network error'));

      await expect(telegramService.sendMessage('Test')).resolves.not.toThrow();
      expect(logger.error).toHaveBeenCalled();
    });
  });

  describe('sendGeofenceAlert', () => {
    it('sends geofence alert with formatted text', async () => {
      (axios.post as jest.Mock).mockResolvedValue({ data: { ok: true } });

      await telegramService.sendGeofenceAlert({
        type: 'geofenceEnter',
        deviceName: 'Device-01',
        geofenceName: 'Zone A',
        latitude: 13.7563,
        longitude: 100.5018,
        speed: 5,
        eventTime: new Date('2024-01-01T12:00:00Z'),
      });

      expect(axios.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          text: expect.stringContaining('Geofence Alert'),
        }),
        expect.any(Object),
      );
    });
  });

  describe('getConfig', () => {
    it('reads from DB when DB has data', async () => {
      (TelegramConfig.findOne as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          botToken: 'hex123',
          chatId: '-100test',
          iv: 'ivhex',
        }),
      });

      const config = await telegramService.getConfig();

      expect(config).toEqual({
        botToken: 'decrypted-hex123',
        chatId: '-100test',
      });
      expect(decrypt).toHaveBeenCalledWith('hex123', 'ivhex');
    });

    it('falls back to env vars when DB returns null', async () => {
      const config = await telegramService.getConfig();

      expect(config).toEqual({
        botToken: 'test-bot-token',
        chatId: 'test-chat-id',
      });
    });

    it('uses cache on subsequent calls', async () => {
      // First call populates cache from env fallback
      await telegramService.getConfig();

      // Second call should use cache, not hit DB again
      const config = await telegramService.getConfig();

      expect(config).toEqual({
        botToken: 'test-bot-token',
        chatId: 'test-chat-id',
      });
      // findOne should only have been called once (from first getConfig)
      expect(TelegramConfig.findOne).toHaveBeenCalledTimes(1);
    });
  });

  describe('invalidateCache', () => {
    it('clears cache so next getConfig re-reads', async () => {
      // First call populates cache
      await telegramService.getConfig();

      // Invalidate
      telegramService.invalidateCache();

      // Second call should re-read (not use cache)
      await telegramService.getConfig();

      // findOne should have been called twice (once per getConfig after invalidation)
      expect(TelegramConfig.findOne).toHaveBeenCalledTimes(2);
    });
  });

  describe('sendTestMessage', () => {
    it('returns { success: true } on successful send', async () => {
      (axios.post as jest.Mock).mockResolvedValue({ data: { ok: true } });

      const result = await telegramService.sendTestMessage('test-token', 'test-chat');

      expect(result.success).toBe(true);
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('test-token/sendMessage'),
        expect.objectContaining({
          text: expect.stringContaining('Test message from IPPTT'),
        }),
        expect.any(Object),
      );
    });

    it('returns { success: false } on send failure', async () => {
      (axios.post as jest.Mock).mockRejectedValue(new Error('Unauthorized'));

      const result = await telegramService.sendTestMessage('bad-token', 'bad-chat');

      expect(result.success).toBe(false);
      expect(logger.warn).toHaveBeenCalled();
    });

    it('returns error description on API failure', async () => {
      const apiError = {
        response: { data: { description: 'bot token not found' } },
      };
      (axios.post as jest.Mock).mockRejectedValue(apiError);

      const result = await telegramService.sendTestMessage('bad-token', 'bad-chat');

      expect(result.success).toBe(false);
      expect(result.error).toBe('bot token not found');
      expect(logger.warn).toHaveBeenCalled();
    });
  });
});
