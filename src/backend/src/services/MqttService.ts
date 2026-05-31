import { MqttClient } from 'mqtt';
import { Server as SocketIOServer } from 'socket.io';
import { getMqttClient } from '../config/mqtt';
import { Device } from '../models/Device';
import { MQTT_TOPICS, SOCKET_ROOMS, SOCKET_EVENTS, DEVICE_OFFLINE_THRESHOLD_MS } from './constants';
import type { DeviceCommand } from './constants';
import { pushNotificationService, PUSH_EVENTS } from './PushNotificationService';
import { logger } from '../utils/logger';

class MqttService {
  private client: MqttClient | null = null;
  private io: SocketIOServer | null = null;
  private offlineCheckInterval: ReturnType<typeof setInterval> | null = null;

  initialize(io: SocketIOServer): void {
    this.io = io;
    this.client = getMqttClient();

    this.client.on('connect', () => {
      this.subscribe();
    });

    this.client.on('message', (topic: string, payload: Buffer) => {
      this.handleMessage(topic, payload);
    });

    // If already connected, subscribe immediately
    if (this.client.connected) {
      this.subscribe();
    }

    this.startOfflineDetection();
  }

  private subscribe(): void {
    if (!this.client) return;

    // Subscribe to talkkonnect status: media/intercom/status/+/+ (state, linkQuality, signalLevel)
    this.client.subscribe(MQTT_TOPICS.DEVICE_STATUS_WILDCARD, (err) => {
      if (err) {
        logger.error('Failed to subscribe to device status topic', { error: err.message });
      } else {
        logger.info('Subscribed to device status updates');
      }
    });
  }

  private async handleMessage(topic: string, payload: Buffer): Promise<void> {
    try {
      // Parse: media/intercom/status/{deviceId}/{subtopic}
      const parts = topic.split('/');
      if (parts.length < 5) return;

      const prefix = `${parts[0]}/${parts[1]}/${parts[2]}`;
      const deviceId = parts[3];
      const suffix = parts[4];

      if (prefix !== 'media/intercom/status') return;

      const value = payload.toString().trim();
      const deviceQuery = { $or: [{ _id: deviceId }, { apiKey: deviceId }, { name: deviceId }] };

      switch (suffix) {
        case 'state':
          await this.handleStatusMessage(deviceId, value);
          break;
        case 'linkQuality':
          await this.handleFieldUpdate(deviceQuery, { linkQuality: value });
          break;
        case 'signalLevel':
          await this.handleFieldUpdate(deviceQuery, { signalLevel: value });
          break;
        default:
          logger.debug(`Unhandled MQTT subtopic: ${suffix}`, { topic, value });
      }
    } catch (error) {
      logger.error('Error handling MQTT message', { topic, error: (error as Error).message });
    }
  }

  private async handleStatusMessage(deviceId: string, value: string): Promise<void> {
    const isOffline = value.toUpperCase() === 'OFFLINE';

    const update: Record<string, unknown> = {
      status: isOffline ? 'offline' : 'online',
      lastSeen: new Date(),
    };

    const device = await Device.findOneAndUpdate(
      { $or: [{ _id: deviceId }, { apiKey: deviceId }, { name: deviceId }] },
      { $set: update },
      { new: true },
    ).lean();

    if (device && this.io) {
      this.emitDeviceStatus(device);
    }

    if (device && isOffline) {
      pushNotificationService.notifyByEventType(PUSH_EVENTS.DEVICE_OFFLINE, {
        title: 'Device Offline',
        body: `${device.name || deviceId} went offline`,
        url: '/devices',
        data: { deviceId: device._id, event: PUSH_EVENTS.DEVICE_OFFLINE },
      }).catch((err) => logger.error('Failed to send offline push', { error: err.message }));
    }
  }

  private async handleFieldUpdate(
    query: Record<string, unknown>,
    fields: Record<string, string>,
  ): Promise<void> {
    const device = await Device.findOneAndUpdate(
      query,
      { $set: { ...fields, lastSeen: new Date() } },
      { new: true },
    ).lean();

    if (device && this.io) {
      this.emitDeviceStatus(device);
    }
  }

  private emitDeviceStatus(device: Record<string, unknown>): void {
    this.io!.to(SOCKET_ROOMS.DEVICES).emit(SOCKET_EVENTS.DEVICE_STATUS, {
      _id: device._id,
      name: device.name,
      status: device.status,
      isMuted: device.isMuted,
      lastSeen: device.lastSeen,
      ipAddress: device.ipAddress,
      hwInfo: device.hwInfo,
      linkQuality: device.linkQuality,
      signalLevel: device.signalLevel,
    });
  }

  /**
   * Send a command to a talkkonnect device via MQTT.
   * Publishes to: media/intercom/setup/{deviceId}/deviceRole
   * Payload: the action string (e.g. "mute", "channelup")
   */
  async sendCommand(deviceId: string, command: DeviceCommand): Promise<void> {
    if (!this.client?.connected) {
      throw new Error('MQTT client not connected');
    }

    const topic = MQTT_TOPICS.DEVICE_COMMAND(deviceId);

    return new Promise((resolve, reject) => {
      this.client!.publish(topic, command, (err) => {
        if (err) {
          reject(new Error(`Failed to publish ${command} command`));
        } else {
          logger.info(`MQTT command sent: ${command} -> ${topic}`);
          resolve();
        }
      });
    });
  }

  private startOfflineDetection(): void {
    this.offlineCheckInterval = setInterval(async () => {
      try {
        const threshold = new Date(Date.now() - DEVICE_OFFLINE_THRESHOLD_MS);

        const offlineDevices = await Device.find({
          status: 'online',
          lastSeen: { $lt: threshold },
        });

        for (const device of offlineDevices) {
          device.status = 'offline';
          await device.save();

          if (this.io) {
            this.io.to(SOCKET_ROOMS.DEVICES).emit(SOCKET_EVENTS.DEVICE_STATUS, {
              _id: device._id,
              name: device.name,
              status: 'offline',
              isMuted: device.isMuted,
              lastSeen: device.lastSeen,
            });
          }

          logger.info(`Device marked offline: ${device.name} (${device._id})`);

          pushNotificationService.notifyByEventType(PUSH_EVENTS.DEVICE_OFFLINE, {
            title: 'Device Offline',
            body: `${device.name} went offline (no heartbeat)`,
            url: '/devices',
            data: { deviceId: device._id, event: PUSH_EVENTS.DEVICE_OFFLINE },
          }).catch((err) => logger.error('Failed to send offline push', { error: err.message }));
        }
      } catch (error) {
        logger.error('Error in offline detection check', { error: (error as Error).message });
      }
    }, 60_000);
  }

  shutdown(): void {
    if (this.offlineCheckInterval) {
      clearInterval(this.offlineCheckInterval);
      this.offlineCheckInterval = null;
    }
  }
}

export const mqttService = new MqttService();
