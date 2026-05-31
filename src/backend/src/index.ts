import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import passport from 'passport';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import { config } from './config';
import { connectDatabase } from './config/database';
import { configurePassport } from './config/passport';
import { errorHandler } from './middleware/errorHandler';
import { apiRateLimiter, authRateLimiter } from './middleware/rateLimiter';
import { authenticate } from './middleware/auth';
import { requireApproved } from './middleware/requireApproved';
import { eventLogService } from './services/EventLogService';
import { mqttService } from './services/MqttService';
import { traccarService } from './services/TraccarService';
import { geofenceAlertService } from './services/GeofenceAlertService';
import { logger } from './utils/logger';
import authRoutes from './routes/auth';
import managerRoutes from './routes/managers';
import mumbleServerRoutes from './routes/mumble/server';
import mumbleServersRoutes from './routes/mumble/servers';
import mumbleChannelRoutes from './routes/mumble/channels';
import mumbleUserRoutes from './routes/mumble/users';
import mumbleSessionRoutes from './routes/mumble/sessions';
import deviceRoutes from './routes/devices';
import locationRoutes from './routes/locations';
import provisionRoutes from './routes/provision';
import logRoutes from './routes/logs';
import settingsRoutes from './routes/settings';
import telegramSettingsRoutes from './routes/telegramSettings';
import sipGatewayRoutes from './routes/sipGateways';
import cctvRoutes from './routes/cctvs';
import geofenceRoutes from './routes/geofences';
import aiBotRoutes from './routes/aiBots';
import pushRoutes from './routes/push';
import notificationPreferencesRoutes from './routes/notificationPreferences';

const app: Express = express();
const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: config.clientUrl,
    credentials: true,
  },
});

// Trust first proxy (nginx-proxy)
app.set('trust proxy', 1);

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://api.mapbox.com", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://api.mapbox.com", "https://cdn.jsdelivr.net"],
      imgSrc: ["'self'", "data:", "blob:", "https://api.mapbox.com", "https://*.mapbox.com", "https://profile.line-scdn.net", "https://*.googleusercontent.com", "https://graph.microsoft.com"],
      connectSrc: ["'self'", "ws:", "wss:", "https://api.mapbox.com", "https://events.mapbox.com", "https://profile.line-scdn.net", "https://cdn.jsdelivr.net", "https://*.ioc.pattaya.go.th", "https://*.noc.nakhoncity.org", "https://*.udoncity.go.th", "https://*.udoncity.go.th:1935"],
      mediaSrc: ["'self'", "blob:", "https://*.ioc.pattaya.go.th", "https://*.noc.nakhoncity.org", "https://*.udoncity.go.th", "https://*.udoncity.go.th:1935"],
      workerSrc: ["'self'", "blob:"],
      childSrc: ["'self'", "blob:"],
      frameSrc: ["'self'", "http://localhost:64737", "https://localhost:64737", "https://app.ipptt.com"],
      fontSrc: ["'self'", "data:", "https://cdn.jsdelivr.net"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: false,
}));
app.use(cors({
  origin: config.clientUrl,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Passport
configurePassport();
app.use(passport.initialize());

// Rate limiting
app.use('/api', apiRateLimiter);
app.use('/api/auth', authRateLimiter);

// Approval gate: all /api routes (except auth, health, provision config pull) require approved status
app.use('/api', (req, res, next) => {
  if (req.path.startsWith('/auth/')) return next();
  if (req.path === '/health') return next();
  // Device config pull uses API key auth, not JWT
  if (req.path.match(/^\/provision\/[^/]+\/config\.xml$/)) return next();
  authenticate(req, res, () => {
    requireApproved(req, res, next);
  });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/managers', managerRoutes);
app.use('/api/mumble/server', mumbleServerRoutes);
app.use('/api/mumble/servers', mumbleServersRoutes);
app.use('/api/mumble/channels', mumbleChannelRoutes);
app.use('/api/mumble/users', mumbleUserRoutes);
app.use('/api/mumble/users', mumbleSessionRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/provision', provisionRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/settings/telegram', telegramSettingsRoutes);
app.use('/api/sip-gateways', sipGatewayRoutes);
app.use('/api/cctvs', cctvRoutes);
app.use('/api/geofences', geofenceRoutes);
app.use('/api/ai-bots', aiBotRoutes);
app.use('/api/push', pushRoutes);
app.use('/api/notifications', notificationPreferencesRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler for API routes
app.use('/api', errorHandler);

// Serve Next.js frontend in production
if (config.nodeEnv === 'production') {
  const frontendDir = path.resolve(__dirname, '../../frontend');
  // next module lives under frontend/node_modules in the container
  const next = require(path.join(frontendDir, 'node_modules/next'));
  const nextApp = next({ dev: false, dir: frontendDir });
  const nextHandler = nextApp.getRequestHandler();
  nextApp.prepare().then(() => {
    app.all('*', (req, res) => nextHandler(req, res));
    logger.info('Next.js frontend ready');
  });
}

// Socket.IO connection
io.on('connection', (socket) => {
  logger.debug(`Socket connected: ${socket.id}`);

  socket.on('join', (room: string) => {
    socket.join(room);
    logger.debug(`Socket ${socket.id} joined room: ${room}`);
  });

  socket.on('disconnect', () => {
    logger.debug(`Socket disconnected: ${socket.id}`);
  });
});

// Make io accessible to routes and services
app.set('io', io);
eventLogService.setSocketServer(io);
mqttService.initialize(io);
traccarService.initialize(io);
geofenceAlertService.initialize(io);

// Start server
async function start(): Promise<void> {
  await connectDatabase();

  // Auto-approve existing managers without status field (migration)
  const { Manager } = await import('./models/Manager');
  const migrated = await Manager.updateMany(
    { status: { $exists: false } },
    { $set: { status: 'approved' } }
  );
  if (migrated.modifiedCount > 0) {
    logger.info(`Auto-approved ${migrated.modifiedCount} existing manager(s)`);
  }

  // Sync Mumble registered users into MongoDB (prevents data loss after DB reset)
  const { mumbleService } = await import('./services/MumbleService');
  mumbleService.syncRegisteredUsers();

  httpServer.listen(config.port, () => {
    logger.info(`Server running on port ${config.port} in ${config.nodeEnv} mode`);
  });
}

start().catch((error) => {
  logger.error('Failed to start server:', error);
  process.exit(1);
});

export { app, io };
