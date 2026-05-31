import axios from 'axios';
import { config } from '../config';
import { logger } from '../utils/logger';
import { TelegramConfig } from '../models/TelegramConfig';
import { decrypt } from '../utils/encryption';

class TelegramService {
  private configCache: { botToken: string; chatId: string } | null = null;

  /**
   * Load config from DB with env var fallback.
   * Cache is stored in memory until invalidateCache() is called.
   */
  async getConfig(): Promise<{ botToken: string; chatId: string }> {
    if (this.configCache) return this.configCache;

    try {
      const dbConfig = await TelegramConfig.findOne().lean();
      if (dbConfig?.botToken && dbConfig?.iv && dbConfig?.chatId) {
        this.configCache = {
          botToken: decrypt(dbConfig.botToken, dbConfig.iv),
          chatId: dbConfig.chatId,
        };
        return this.configCache;
      }
    } catch (error) {
      logger.warn('Failed to read Telegram config from DB, falling back to env', {
        error: (error as Error).message,
      });
    }

    this.configCache = {
      botToken: config.telegram.botToken,
      chatId: config.telegram.chatId,
    };
    return this.configCache;
  }

  /** Force re-read from DB on next getConfig/sendMessage call */
  invalidateCache(): void {
    this.configCache = null;
  }

  async isConfigured(): Promise<boolean> {
    const { botToken, chatId } = await this.getConfig();
    return !!botToken && !!chatId;
  }

  async sendMessage(text: string): Promise<void> {
    const { botToken, chatId } = await this.getConfig();

    if (!botToken || !chatId) {
      logger.debug('Telegram not configured, skipping notification');
      return;
    }

    try {
      await axios.post(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
        },
        { timeout: 10_000 },
      );
    } catch (error: any) {
      logger.error('Failed to send Telegram message', {
        error: error.message,
        response: error.response?.data,
      });
    }
  }

  async sendGeofenceAlert(params: {
    type: 'geofenceEnter' | 'geofenceExit';
    deviceName: string;
    geofenceName: string;
    latitude: number;
    longitude: number;
    speed: number;
    eventTime: Date;
  }): Promise<void> {
    const icon = params.type === 'geofenceEnter' ? '🟢 ENTERED' : '🔴 EXITED';
    const mapsUrl = `https://www.google.com/maps?q=${params.latitude},${params.longitude}`;

    const text = [
      `<b>🔔 Geofence Alert</b>`,
      ``,
      `${icon} zone <b>${params.geofenceName}</b>`,
      `Device: <b>${params.deviceName}</b>`,
      `Speed: ${(params.speed * 1.852).toFixed(1)} km/h`,
      `Time: ${params.eventTime.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}`,
      `<a href="${mapsUrl}">📍 View on Map</a>`,
    ].join('\n');

    await this.sendMessage(text);
  }

  /** Send a test message with explicit credentials (for POST /test endpoint) */
  async sendTestMessage(botToken: string, chatId: string): Promise<{ success: boolean; error?: string }> {
    try {
      await axios.post(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          chat_id: chatId,
          text: 'Test message from IPPTT. Connection successful!',
          parse_mode: 'HTML',
        },
        { timeout: 10_000 },
      );
      return { success: true };
    } catch (error: any) {
      const description = error.response?.data?.description || error.message;
      logger.warn('Test message failed', {
        error: description,
        response: error.response?.data,
      });
      return { success: false, error: description };
    }
  }
}

export const telegramService = new TelegramService();
