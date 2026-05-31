import mqtt, { MqttClient } from 'mqtt';
import { config } from './index';
import { logger } from '../utils/logger';

let client: MqttClient | null = null;

export function getMqttClient(): MqttClient {
  if (!client) {
    client = mqtt.connect(config.mqtt.brokerUrl, {
      username: config.mqtt.username || undefined,
      password: config.mqtt.password || undefined,
      reconnectPeriod: 5000,
      connectTimeout: 10000,
    });

    client.on('connect', () => {
      logger.info('MQTT client connected to broker');
    });

    client.on('error', (error) => {
      logger.error('MQTT client error:', error);
    });

    client.on('reconnect', () => {
      logger.debug('MQTT client reconnecting...');
    });

    client.on('close', () => {
      logger.debug('MQTT client disconnected');
    });
  }

  return client;
}

export function closeMqttClient(): void {
  if (client) {
    client.end();
    client = null;
  }
}
