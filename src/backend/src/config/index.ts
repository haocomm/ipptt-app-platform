import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/ipptt',

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
  },

  oauth: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      callbackUrl: process.env.GOOGLE_CALLBACK_URL || '/api/auth/google/callback',
    },
    azure: {
      clientId: process.env.AZURE_CLIENT_ID || '',
      clientSecret: process.env.AZURE_CLIENT_SECRET || '',
      tenantId: process.env.AZURE_TENANT_ID || '',
      callbackUrl: process.env.AZURE_CALLBACK_URL || '/api/auth/azure/callback',
    },
    line: {
      channelId: process.env.LINE_CHANNEL_ID || '',
      channelSecret: process.env.LINE_CHANNEL_SECRET || '',
      callbackUrl: process.env.LINE_CALLBACK_URL || '/api/auth/line/callback',
    },
  },

  mumble: {
    iceHost: process.env.MUMBLE_ICE_HOST || 'mumble',
    icePort: parseInt(process.env.MUMBLE_ICE_PORT || '6502', 10),
  },

  traccar: {
    apiUrl: process.env.TRACCAR_API_URL || 'http://traccar:8082/api',
    apiToken: process.env.TRACCAR_API_TOKEN || '',
    email: process.env.TRACCAR_EMAIL || 'admin',
    password: process.env.TRACCAR_PASSWORD || 'admin',
  },

  mqtt: {
    brokerUrl: process.env.MQTT_BROKER_URL || 'mqtt://mosquitto:1883',
    username: process.env.MQTT_USERNAME || '',
    password: process.env.MQTT_PASSWORD || '',
  },

  session: {
    secret: process.env.SESSION_SECRET || 'dev-session-secret',
  },

  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || '',
    chatId: process.env.TELEGRAM_CHAT_ID || '',
    encryptionKey: process.env.TELEGRAM_ENCRYPTION_KEY || '',
  },

  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
    subject: process.env.VAPID_SUBJECT || 'mailto:admin@ipptt.com',
  },

  clientUrl: process.env.CLIENT_URL || 'http://localhost:3001',
};

// Crash early in production if critical secrets are missing (silent fallback → 401 for all users)
if (config.nodeEnv === 'production') {
  if (config.jwt.secret === 'dev-jwt-secret-change-in-production') {
    console.error('FATAL: JWT_SECRET is not set. Set JWT_SECRET in .env or docker-compose environment.');
    process.exit(1);
  }
  if (config.jwt.refreshSecret === 'dev-refresh-secret-change-in-production') {
    console.error('FATAL: JWT_REFRESH_SECRET is not set. Set JWT_REFRESH_SECRET in .env or docker-compose environment.');
    process.exit(1);
  }
}
