import axios, { AxiosInstance } from 'axios';
import WebSocket from 'ws';
import { Server as SocketIOServer } from 'socket.io';
import { config } from '../config';
import { GeofenceAlert } from '../models/GeofenceAlert';
import { telegramService } from './TelegramService';
import { SOCKET_ROOMS, SOCKET_EVENTS } from './constants';
import { pushNotificationService, PUSH_EVENTS } from './PushNotificationService';
import { logger } from '../utils/logger';

interface TraccarEvent {
  id: number;
  type: string;
  deviceId: number;
  geofenceId: number;
  eventTime: string;
  positionId: number;
}

interface TraccarGeofence {
  id: number;
  name: string;
  area: string;
}

interface TraccarDevice {
  id: number;
  name: string;
}

interface TraccarPosition {
  id: number;
  latitude: number;
  longitude: number;
  speed: number;
}

class GeofenceAlertService {
  private client: AxiosInstance;
  private io: SocketIOServer | null = null;
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private geofenceCache: Map<number, string> = new Map();
  private deviceCache: Map<number, string> = new Map();
  private positionCache: Map<number, TraccarPosition> = new Map();

  constructor() {
    const defaultHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
    this.client = axios.create({
      baseURL: config.traccar.apiUrl,
      timeout: 10_000,
      headers: config.traccar.apiToken
        ? { ...defaultHeaders, Authorization: `Bearer ${config.traccar.apiToken}` }
        : defaultHeaders,
      ...(!config.traccar.apiToken && config.traccar.email
        ? { auth: { username: config.traccar.email, password: config.traccar.password } }
        : {}),
    });
  }

  initialize(io: SocketIOServer): void {
    this.io = io;
    this.ensureNotifications()
      .then(() => this.refreshCaches())
      .then(() => {
        this.connectWebSocket();
        // Refresh caches every 5 minutes to pick up new geofences/devices
        setInterval(() => this.refreshCaches(), 5 * 60_000);
        logger.info('GeofenceAlertService: initialized with WebSocket');
      });
  }

  /**
   * Ensure Traccar has geofenceEnter/geofenceExit notification configs.
   * Without these, Traccar won't emit geofence events over WebSocket.
   */
  private async ensureNotifications(): Promise<void> {
    const REQUIRED = [
      { type: 'geofenceEnter' as const },
      { type: 'geofenceExit' as const },
    ];

    try {
      const { data: existing } = await this.client.get<Array<{
        id: number;
        type: string;
        always?: boolean;
        notificators?: string;
        calendarId?: number;
        commandId?: number;
        attributes?: Record<string, unknown>;
      }>>('/notifications');

      for (const { type } of REQUIRED) {
        const found = existing.find((n) => n.type === type);
        if (found) {
          // Merge: preserve all existing fields, only ensure notificators includes 'web'
          const currentNotificators = found.notificators ?? '';
          const hasWeb = currentNotificators.split(',').map(s => s.trim()).includes('web');
          const notificators = hasWeb ? currentNotificators : `${currentNotificators},web`.replace(/^,/, '');

          await this.client.put(`/notifications/${found.id}`, {
            ...found,
            always: true,
            notificators,
          });
          logger.info(`GeofenceAlertService: ensured notification "${type}" (id: ${found.id})`);
        } else {
          const { data: created } = await this.client.post('/notifications', {
            type,
            always: true,
            notificators: 'web',
            calendarId: 0,
            commandId: 0,
            attributes: {},
          });
          logger.info(`GeofenceAlertService: created notification "${type}" (id: ${created.id})`);
        }
      }
    } catch (error) {
      logger.warn('GeofenceAlertService: failed to ensure notifications', {
        error: (error as Error).message,
      });
    }
  }

  private async connectWebSocket(): Promise<void> {
    // Build WebSocket URL from API URL
    const apiUrl = config.traccar.apiUrl; // e.g. http://traccar:8082/api
    const wsBase = apiUrl.replace(/^http/, 'ws').replace(/\/api$/, '');
    const wsUrl = `${wsBase}/api/socket`;

    // Traccar WebSocket requires a session cookie (Bearer/Basic don't work for WS)
    let cookie = '';
    const email = config.traccar.email;
    const password = config.traccar.password;
    if (email && password) {
      try {
        const sessionUrl = apiUrl.replace(/\/api$/, '/api/session');
        const res = await axios.post(
          sessionUrl,
          `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`,
          { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
        );
        const setCookie = res.headers['set-cookie'];
        if (setCookie) {
          cookie = setCookie.map((c: string) => c.split(';')[0]).join('; ');
        }
        logger.info('GeofenceAlertService: Traccar session created for WebSocket');
      } catch (e) {
        logger.warn('GeofenceAlertService: failed to get Traccar session', { error: (e as Error).message });
      }
    }

    if (!cookie) {
      logger.warn('GeofenceAlertService: no session cookie, cannot connect WebSocket');
      this.scheduleReconnect();
      return;
    }

    logger.info(`GeofenceAlertService: connecting to ${wsUrl}`);

    this.ws = new WebSocket(wsUrl, { headers: { Cookie: cookie } });

    this.ws.on('open', () => {
      logger.info('GeofenceAlertService: WebSocket connected to Traccar');
    });

    this.ws.on('message', async (data: WebSocket.Data) => {
      try {
        const message = JSON.parse(data.toString());

        // Traccar WebSocket sends: { devices: [], positions: [], events: [] }
        if (message.positions) {
          for (const pos of message.positions) {
            this.positionCache.set(pos.id, pos);
          }
        }

        if (message.events) {
          for (const event of message.events) {
            if (event.type === 'geofenceEnter' || event.type === 'geofenceExit') {
              await this.handleGeofenceEvent(event);
            }
          }
        }
      } catch (error) {
        logger.debug('GeofenceAlertService: failed to parse WS message', {
          error: (error as Error).message,
        });
      }
    });

    this.ws.on('close', (code, reason) => {
      logger.warn(`GeofenceAlertService: WebSocket closed (${code}: ${reason}), reconnecting in 10s`);
      this.scheduleReconnect();
    });

    this.ws.on('error', (error) => {
      logger.warn('GeofenceAlertService: WebSocket error', { error: error.message });
      this.ws?.close();
    });
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectWebSocket();
    }, 10_000);
  }

  private async handleGeofenceEvent(event: TraccarEvent): Promise<void> {
    try {
      // Skip if already processed
      const exists = await GeofenceAlert.exists({ traccarEventId: event.id });
      if (exists) return;

      // Get position for coordinates
      let lat = 0, lng = 0, speed = 0;
      if (event.positionId) {
        // Check position cache first (from WS positions stream)
        const cached = this.positionCache.get(event.positionId);
        if (cached) {
          lat = cached.latitude;
          lng = cached.longitude;
          speed = cached.speed;
        } else {
          try {
            const { data: positions } = await this.client.get<TraccarPosition[]>('/positions', {
              params: { id: event.positionId },
            });
            if (positions.length > 0) {
              lat = positions[0].latitude;
              lng = positions[0].longitude;
              speed = positions[0].speed;
            }
          } catch {
            // Use 0,0 if position fetch fails
          }
        }
      }

      // Refresh caches if we don't know this device/geofence
      if (!this.deviceCache.has(event.deviceId) || !this.geofenceCache.has(event.geofenceId)) {
        await this.refreshCaches();
      }

      const deviceName = this.deviceCache.get(event.deviceId) || `Device ${event.deviceId}`;
      const geofenceName = this.geofenceCache.get(event.geofenceId) || `Zone ${event.geofenceId}`;

      const alert = await GeofenceAlert.create({
        traccarEventId: event.id,
        type: event.type as 'geofenceEnter' | 'geofenceExit',
        deviceName,
        traccarDeviceId: event.deviceId,
        geofenceName,
        traccarGeofenceId: event.geofenceId,
        latitude: lat,
        longitude: lng,
        speed,
        eventTime: new Date(event.eventTime),
        notified: false,
      });

      // Emit via Socket.IO
      if (this.io) {
        this.io.to(SOCKET_ROOMS.ALERTS).emit(SOCKET_EVENTS.GEOFENCE_ALERT, alert.toObject());
      }

      // Send Telegram notification
      await telegramService.sendGeofenceAlert({
        type: event.type as 'geofenceEnter' | 'geofenceExit',
        deviceName,
        geofenceName,
        latitude: lat,
        longitude: lng,
        speed,
        eventTime: new Date(event.eventTime),
      });

      // Send push notification
      const direction = event.type === 'geofenceEnter' ? 'entered' : 'exited';
      pushNotificationService.notifyByEventType(PUSH_EVENTS.GEOFENCE_ALERT, {
        title: 'Geofence Alert',
        body: `${deviceName} ${direction} ${geofenceName}`,
        url: '/locations',
        data: { alertId: alert._id, event: PUSH_EVENTS.GEOFENCE_ALERT },
      }).catch((err) => logger.error('Failed to send geofence push', { error: err.message }));

      await GeofenceAlert.updateOne({ _id: alert._id }, { notified: true });

      logger.info(`Geofence alert: ${deviceName} ${event.type} ${geofenceName}`);
    } catch (error) {
      logger.error('Failed to handle geofence event', {
        eventId: event.id,
        error: (error as Error).message,
      });
    }
  }

  private async refreshCaches(): Promise<void> {
    try {
      const [{ data: geofences }, { data: devices }] = await Promise.all([
        this.client.get<TraccarGeofence[]>('/geofences'),
        this.client.get<TraccarDevice[]>('/devices'),
      ]);

      this.geofenceCache.clear();
      for (const g of geofences) this.geofenceCache.set(g.id, g.name);

      this.deviceCache.clear();
      for (const d of devices) this.deviceCache.set(d.id, d.name);
    } catch (error) {
      logger.warn('Failed to refresh geofence/device caches', { error: (error as Error).message });
    }
  }

  shutdown(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export const geofenceAlertService = new GeofenceAlertService();
