import axios, { AxiosInstance } from 'axios';
import WebSocket from 'ws';
import { Server as SocketIOServer } from 'socket.io';
import { config } from '../config';
import { Device } from '../models/Device';
import { GeofenceDeviceLink } from '../models/GeofenceDeviceLink';
import { SOCKET_ROOMS, SOCKET_EVENTS } from './constants';
import { logger } from '../utils/logger';

interface TraccarPosition {
  id: number;
  deviceId: number;
  latitude: number;
  longitude: number;
  speed: number;
  course: number;
  fixTime: string;
  deviceName?: string;
  status?: string;
}

interface DevicePosition {
  deviceId: string;
  traccarDeviceId: number;
  deviceName: string;
  lat: number;
  lng: number;
  speed: number;
  course: number;
  timestamp: string;
  status: string;
}

class TraccarService {
  private client: AxiosInstance;
  private io: SocketIOServer | null = null;
  private ws: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private deviceMap: Map<number, { _id: string; name: string; status: string }> = new Map();

  constructor() {
    this.client = axios.create({
      baseURL: config.traccar.apiUrl,
      timeout: 10_000,
      headers: {
        'Content-Type': 'application/json',
        ...(config.traccar.apiToken
          ? { Authorization: `Bearer ${config.traccar.apiToken}` }
          : {}),
      },
      // Use Basic Auth when no API token is configured
      ...(!config.traccar.apiToken && config.traccar.email
        ? { auth: { username: config.traccar.email, password: config.traccar.password } }
        : {}),
    });
  }

  initialize(io: SocketIOServer): void {
    this.io = io;
    this.refreshDeviceMap().then(() => {
      this.connectWebSocket();
    });
  }

  private async refreshDeviceMap(): Promise<void> {
    try {
      const devices = await Device.find({ traccarId: { $exists: true, $ne: null } }).lean();
      this.deviceMap.clear();
      for (const d of devices) {
        if (d.traccarId) {
          this.deviceMap.set(d.traccarId, {
            _id: d._id.toString(),
            name: d.name,
            status: d.status,
          });
        }
      }
      logger.debug(`TraccarService: loaded ${this.deviceMap.size} device mappings`);
    } catch (error) {
      logger.error('Failed to refresh device map', { error: (error as Error).message });
    }
  }

  async getPositions(): Promise<DevicePosition[]> {
    try {
      const [{ data: positions }, { data: traccarDevices }] = await Promise.all([
        this.client.get('/positions'),
        this.client.get('/devices'),
      ]);
      await this.refreshDeviceMap();

      // Build Traccar status map and sync status back to MongoDB
      const traccarStatusMap = new Map<number, string>();
      for (const td of (traccarDevices ?? [])) {
        traccarStatusMap.set(td.id, td.status ?? 'unknown');
        // Sync status to MongoDB in background
        const mapped = this.deviceMap.get(td.id);
        if (mapped && mapped.status !== td.status) {
          Device.updateOne(
            { traccarId: td.id },
            { $set: { status: td.status, lastSeen: td.lastUpdate ? new Date(td.lastUpdate) : new Date() } },
          ).exec().catch(() => {});
        }
      }

      return (positions ?? []).map((pos: TraccarPosition) => {
        const device = this.deviceMap.get(pos.deviceId);
        return {
          deviceId: device?._id ?? String(pos.deviceId),
          traccarDeviceId: pos.deviceId,
          deviceName: device?.name ?? `Device ${pos.deviceId}`,
          lat: pos.latitude,
          lng: pos.longitude,
          speed: pos.speed,
          course: pos.course,
          timestamp: pos.fixTime,
          status: traccarStatusMap.get(pos.deviceId) ?? 'unknown',
        };
      });
    } catch (error) {
      logger.warn('Failed to fetch Traccar positions', { error: (error as Error).message });
      return [];
    }
  }

  async getPositionHistory(
    traccarDeviceId: number,
    from: string,
    to: string,
  ): Promise<DevicePosition[]> {
    try {
      const { data } = await this.client.get('/positions', {
        params: { deviceId: traccarDeviceId, from, to },
      });

      const device = this.deviceMap.get(traccarDeviceId);

      return (data ?? []).map((pos: TraccarPosition) => ({
        deviceId: device?._id ?? String(pos.deviceId),
        traccarDeviceId: pos.deviceId,
        deviceName: device?.name ?? `Device ${pos.deviceId}`,
        lat: pos.latitude,
        lng: pos.longitude,
        speed: pos.speed,
        course: pos.course,
        timestamp: pos.fixTime,
        status: device?.status ?? 'unknown',
      }));
    } catch (error) {
      logger.warn('Failed to fetch position history', { error: (error as Error).message });
      return [];
    }
  }

  /** Create a device in Traccar and return its Traccar ID */
  async createDevice(name: string, uniqueId: string): Promise<number> {
    const { data } = await this.client.post('/devices', { name, uniqueId });
    return data.id;
  }

  /** Link a device to specific geofences by ID. When called with no geofenceIds, does nothing. */
  async linkDeviceToGeofences(traccarDeviceId: number, geofenceIds?: number[]): Promise<void> {
    if (!geofenceIds || geofenceIds.length === 0) {
      logger.info(`Device ${traccarDeviceId}: no geofenceIds provided, skipping link`);
      return;
    }
    try {
      for (const geofenceId of geofenceIds) {
        await this.client.post('/permissions', { deviceId: traccarDeviceId, geofenceId });
      }
      logger.info(`Device ${traccarDeviceId} linked to ${geofenceIds.length} geofences`);
    } catch (error) {
      logger.warn('Failed to link device to geofences', { error: (error as Error).message });
    }
  }

  /** Get all Traccar permissions associated with a specific geofence ID (reads from MongoDB — Traccar v6 dropped GET /permissions) */
  async getPermissionsByGeofence(geofenceId: number): Promise<Array<{ id: number; deviceId: number; geofenceId: number }>> {
    const links = await GeofenceDeviceLink.find({ geofenceId });
    return links.map(link => ({
      id: 0, // MongoDB links don't have Traccar permission IDs
      deviceId: link.deviceId,
      geofenceId: link.geofenceId,
    }));
  }

  /** Delete a permission by deviceId + geofenceId. Traccar v6 requires JSON body, not path param. */
  async deletePermission(deviceId: number, geofenceId: number): Promise<void> {
    await this.client.delete('/permissions', { data: { deviceId, geofenceId } });
  }

  /** Delete a geofence-device link from MongoDB without calling Traccar API */
  async deleteLinkByDeviceAndGeofence(deviceId: number, geofenceId: number): Promise<void> {
    await GeofenceDeviceLink.deleteOne({ deviceId, geofenceId });
  }

  /** Link a geofence to specific devices, creating one permission per device */
  async linkGeofenceToDevices(geofenceId: number, deviceIds: number[]): Promise<void> {
    for (const deviceId of deviceIds) {
      await this.client.post('/permissions', { deviceId, geofenceId });
      await GeofenceDeviceLink.updateOne(
        { deviceId, geofenceId },
        { deviceId, geofenceId },
        { upsert: true },
      );
    }
    logger.info(`Geofence ${geofenceId} linked to ${deviceIds.length} devices`);
  }

  /**
   * Reconcile geofence-device assignments atomically.
   * 1) GET current permissions for the geofence (from MongoDB)
   * 2) Compute diff: remove devices no longer in desired list, add new devices
   * 3) DELETE removed permissions by permission.id, POST new permissions
   */
  async reconcileGeofenceAssignments(geofenceId: number, deviceIds: number[]): Promise<void> {
    const currentPermissions = await this.getPermissionsByGeofence(geofenceId);
    const currentDeviceIds = currentPermissions.map(p => p.deviceId);

    const toRemove = currentPermissions.filter(p => !deviceIds.includes(p.deviceId));
    const toAdd = deviceIds.filter(id => !currentDeviceIds.includes(id));

    for (const perm of toRemove) {
      try {
        // Traccar v6: DELETE /permissions requires JSON body { deviceId, geofenceId }
        await this.client.delete('/permissions', { data: { deviceId: perm.deviceId, geofenceId } });
      } catch {
        // Traccar v6 may not have the permission, just clean up MongoDB
      }
      await GeofenceDeviceLink.deleteOne({ deviceId: perm.deviceId, geofenceId });
    }
    for (const deviceId of toAdd) {
      await this.client.post('/permissions', { deviceId, geofenceId });
      await GeofenceDeviceLink.updateOne(
        { deviceId, geofenceId },
        { deviceId, geofenceId },
        { upsert: true },
      );
    }

    logger.info(
      `Geofence ${geofenceId}: reconciled assignments — removed ${toRemove.length}, added ${toAdd.length}`
    );
  }

  /** Delete a device from Traccar by its Traccar ID */
  async deleteDevice(traccarId: number): Promise<void> {
    await this.client.delete(`/devices/${traccarId}`);
  }

  /** Update a device in Traccar */
  async updateDevice(traccarId: number, updates: { name?: string; uniqueId?: string }): Promise<void> {
    // Traccar PUT requires the full device object, so fetch first
    const { data: device } = await this.client.get(`/devices/${traccarId}`);
    await this.client.put(`/devices/${traccarId}`, { ...device, ...updates });
  }

  private async connectWebSocket(): Promise<void> {
    const wsUrl = config.traccar.apiUrl
      .replace(/^http/, 'ws')
      .replace(/\/api$/, '/api/socket');

    try {
      // Traccar WebSocket always requires a session cookie (Bearer tokens don't work for WS)
      let cookie = '';
      const email = config.traccar.email;
      const password = config.traccar.password;
      if (email) {
        try {
          const sessionUrl = config.traccar.apiUrl.replace(/\/api$/, '/api/session');
          const res = await axios.post(sessionUrl, `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          });
          const setCookie = res.headers['set-cookie'];
          if (setCookie) {
            cookie = setCookie.map((c: string) => c.split(';')[0]).join('; ');
          }
          logger.info('Traccar session created for WebSocket');
        } catch (e) {
          logger.warn('Failed to get Traccar session for WebSocket', { error: (e as Error).message });
          this.scheduleReconnect();
          return;
        }
      }

      if (!cookie) {
        logger.warn('No Traccar session cookie, skipping WebSocket connection');
        this.scheduleReconnect();
        return;
      }

      this.ws = new WebSocket(wsUrl, { headers: { Cookie: cookie } });

      this.ws.on('open', () => {
        logger.info('Traccar WebSocket connected');
      });

      this.ws.on('message', (raw: WebSocket.Data) => {
        this.handleWebSocketMessage(raw);
      });

      this.ws.on('close', () => {
        logger.warn('Traccar WebSocket disconnected, reconnecting in 5s...');
        this.scheduleReconnect();
      });

      this.ws.on('error', (error) => {
        logger.error('Traccar WebSocket error', { error: (error as Error).message });
      });
    } catch (error) {
      logger.error('Failed to connect Traccar WebSocket', { error: (error as Error).message });
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectWebSocket();
    }, 5000);
  }

  private handleWebSocketMessage(raw: WebSocket.Data): void {
    try {
      const message = JSON.parse(raw.toString());

      if (message.positions && Array.isArray(message.positions)) {
        for (const pos of message.positions) {
          const device = this.deviceMap.get(pos.deviceId);
          if (!device) continue;

          const update: DevicePosition = {
            deviceId: device._id,
            traccarDeviceId: pos.deviceId,
            deviceName: device.name,
            lat: pos.latitude,
            lng: pos.longitude,
            speed: pos.speed ?? 0,
            course: pos.course ?? 0,
            timestamp: pos.fixTime ?? new Date().toISOString(),
            status: device.status,
          };

          if (this.io) {
            this.io.to(SOCKET_ROOMS.LOCATIONS).emit(SOCKET_EVENTS.LOCATION_UPDATE, update);
          }
        }
      }
    } catch (error) {
      logger.debug('Failed to parse Traccar WebSocket message');
    }
  }

  shutdown(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

export const traccarService = new TraccarService();
