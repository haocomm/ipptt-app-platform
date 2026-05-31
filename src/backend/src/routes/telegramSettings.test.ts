import { Request, Response, NextFunction } from 'express';
import request from 'supertest';
import express from 'express';

// --- Mocks for main describe block (admin role) ---

jest.mock('../middleware/auth', () => ({
  authenticate: (req: Request, _res: Response, next: NextFunction) => {
    req.jwtPayload = { id: '507f1f77bcf86cd799439011', email: 'admin@test.com', role: 'admin' };
    next();
  },
}));
jest.mock('../middleware/roles', () => ({
  requireRole: () => (_req: Request, _res: Response, next: NextFunction) => next(),
}));

jest.mock('../utils/encryption', () => ({
  encrypt: jest.fn().mockImplementation((plaintext: string) => ({
    encryptedData: `encrypted:${plaintext}`,
    iv: 'abcdef1234567890abcdef1234567890',
  })),
  decrypt: jest.fn().mockImplementation((data: string, _iv: string) => {
    if (data.startsWith('encrypted:')) return data.slice('encrypted:'.length);
    return `decrypted:${data}`;
  }),
}));

jest.mock('../utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

jest.mock('../services/TelegramService', () => {
  const actual = jest.requireActual('../services/TelegramService');
  return {
    telegramService: {
      ...actual.telegramService,
      isConfigured: jest.fn(),
      invalidateCache: jest.fn(),
      sendTestMessage: jest.fn(),
    },
  };
});

jest.mock('../models/TelegramConfig', () => ({
  TelegramConfig: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
}));

import telegramSettingsRoutes from './telegramSettings';
import { TelegramConfig } from '../models/TelegramConfig';
import { telegramService } from '../services/TelegramService';

const app = express();
app.use(express.json());
app.use('/api/settings/telegram', telegramSettingsRoutes);

describe('Telegram Settings Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/settings/telegram', () => {
    it('returns configured=false with lastFour=null when no DB config', async () => {
      (TelegramConfig.findOne as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue(null),
      });
      (telegramService.isConfigured as jest.Mock).mockResolvedValue(false);

      const res = await request(app).get('/api/settings/telegram');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({
        configured: false,
        lastFour: null,
        isEnabled: true,
        hasChatId: false,
      });
    });

    it('returns masked credentials when DB config exists', async () => {
      (TelegramConfig.findOne as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          botToken: 'encrypted:real-token',
          chatId: '-100test',
          iv: 'ivhex',
          isEnabled: true,
        }),
      });
      (telegramService.isConfigured as jest.Mock).mockResolvedValue(true);

      const res = await request(app).get('/api/settings/telegram');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.configured).toBe(true);
      // decrypt('encrypted:real-token') = 'real-token', last 4 = 'oken', so '...oken'
      expect(res.body.data.lastFour).toBe('...oken');
      expect(res.body.data.isEnabled).toBe(true);
      expect(res.body.data.hasChatId).toBe(true);
    });

    it('never returns full botToken or chatId in response (TG-06)', async () => {
      (TelegramConfig.findOne as jest.Mock).mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          botToken: 'encrypted:real-token',
          chatId: '-100test',
          iv: 'ivhex',
          isEnabled: true,
        }),
      });
      (telegramService.isConfigured as jest.Mock).mockResolvedValue(true);

      const res = await request(app).get('/api/settings/telegram');

      expect(res.body).not.toHaveProperty('data.botToken');
      expect(res.body).not.toHaveProperty('data.chatId');
    });
  });

  describe('PUT /api/settings/telegram', () => {
    it('saves encrypted config and invalidates cache (TG-04)', async () => {
      (TelegramConfig.findOneAndUpdate as jest.Mock).mockResolvedValue({});

      const res = await request(app)
        .put('/api/settings/telegram')
        .send({ botToken: 'new-token', chatId: '-456', isEnabled: true });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(telegramService.invalidateCache).toHaveBeenCalled();
      expect(TelegramConfig.findOneAndUpdate).toHaveBeenCalledWith(
        {},
        expect.objectContaining({
          $set: expect.objectContaining({
            botToken: expect.stringMatching(/^encrypted:/),
            chatId: '-456',
            isEnabled: true,
          }),
        }),
        { upsert: true },
      );
    });

    it('returns masked credentials in response', async () => {
      (TelegramConfig.findOneAndUpdate as jest.Mock).mockResolvedValue({});

      const res = await request(app)
        .put('/api/settings/telegram')
        .send({ botToken: 'new-token', chatId: '-456', isEnabled: true });

      expect(res.status).toBe(200);
      // 'new-token' has 9 chars, last 4 = 'oken', so '*****oken'
      expect(res.body.data.lastFour).toBe('*****oken');
      expect(res.body.data.configured).toBe(true);
      expect(res.body.data.hasChatId).toBe(true);
      expect(res.body.data.isEnabled).toBe(true);
      expect(res.body.data.message).toBe(
        'Telegram configuration saved. New credentials active immediately.',
      );
    });

    it('with empty strings clears credentials and returns configured=false', async () => {
      (TelegramConfig.findOneAndUpdate as jest.Mock).mockResolvedValue({});

      const res = await request(app)
        .put('/api/settings/telegram')
        .send({ botToken: '', chatId: '' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.configured).toBe(false);
      expect(TelegramConfig.findOneAndUpdate).toHaveBeenCalledWith(
        {},
        expect.objectContaining({
          $set: expect.objectContaining({
            botToken: expect.stringMatching(/^encrypted:/),
            chatId: '',
          }),
        }),
        { upsert: true },
      );
    });

    it('with partial fields validates correctly', async () => {
      (TelegramConfig.findOneAndUpdate as jest.Mock).mockResolvedValue({});

      const res = await request(app)
        .put('/api/settings/telegram')
        .send({ botToken: '', chatId: '' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('POST /api/settings/telegram/test', () => {
    it('with valid credentials returns success', async () => {
      (telegramService.sendTestMessage as jest.Mock).mockResolvedValue({ success: true });

      const res = await request(app)
        .post('/api/settings/telegram/test')
        .send({ botToken: 'test-token', chatId: '-789' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.message).toBe(
        'Test message sent successfully. Check your Telegram.',
      );
    });

    it('with invalid credentials returns 400 with error detail and TEST_FAILED code', async () => {
      (telegramService.sendTestMessage as jest.Mock).mockResolvedValue({
        success: false,
        error: 'bot token not found',
      });

      const res = await request(app)
        .post('/api/settings/telegram/test')
        .send({ botToken: 'bad-token', chatId: '-789' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('TEST_FAILED');
      expect(res.body.error.message).toBe('bot token not found');
    });
  });
});

describe('Admin authorization (TG-07)', () => {
  let nonAdminApp: express.Application;

  beforeAll(() => {
    // Reset module cache so require() re-evaluates with fresh mocks
    jest.resetModules();

    jest.doMock('../middleware/auth', () => ({
      authenticate: (req: Request, _res: Response, next: NextFunction) => {
        req.jwtPayload = {
          id: '507f1f77bcf86cd799439011',
          email: 'user@test.com',
          role: 'user',
        };
        next();
      },
    }));
    jest.doMock('../middleware/roles', () => ({
      requireRole:
        (...roles: string[]) =>
        (req: Request, res: Response, next: NextFunction) => {
          if (!req.jwtPayload || !roles.includes(req.jwtPayload.role)) {
            res.status(403).json({
              success: false,
              error: {
                message: 'Insufficient permissions',
                code: 'FORBIDDEN',
              },
            });
            return;
          }
          next();
        },
    }));
    jest.doMock('../middleware/validate', () => ({
      validate:
        () =>
        (_req: Request, _res: Response, next: NextFunction) =>
          next(),
    }));
    jest.doMock('../utils/encryption', () => ({
      encrypt: jest.fn(),
      decrypt: jest.fn(),
    }));
    jest.doMock('../utils/logger', () => ({
      logger: {
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        debug: jest.fn(),
      },
    }));
    jest.doMock('../services/TelegramService', () => ({
      telegramService: {
        isConfigured: jest.fn(),
        invalidateCache: jest.fn(),
        sendTestMessage: jest.fn(),
      },
    }));
    jest.doMock('../models/TelegramConfig', () => ({
      TelegramConfig: {
        findOne: jest.fn(),
        findOneAndUpdate: jest.fn(),
      },
    }));

    const express = require('express') as typeof import('express');
    const routes = require('./telegramSettings').default;
    nonAdminApp = express();
    nonAdminApp.use(express.json());
    nonAdminApp.use('/api/settings/telegram', routes);
  });

  it('GET returns 403 for non-admin users', async () => {
    const res = await request(nonAdminApp).get('/api/settings/telegram');
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('PUT returns 403 for non-admin users', async () => {
    const res = await request(nonAdminApp)
      .put('/api/settings/telegram')
      .send({ botToken: 'test', chatId: '-456' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('POST /test returns 403 for non-admin users', async () => {
    const res = await request(nonAdminApp)
      .post('/api/settings/telegram/test')
      .send({ botToken: 'test', chatId: '-789' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
