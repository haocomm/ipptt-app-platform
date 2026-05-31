// Re-export shared constants for backend services
export const SOCKET_ROOMS = {
  LOGS: 'logs',
  DEVICES: 'devices',
  LOCATIONS: 'locations',
  DASHBOARD: 'dashboard',
  ALERTS: 'alerts',
} as const;

export const SOCKET_EVENTS = {
  LOG_NEW: 'log:new',
  DEVICE_STATUS: 'device:status',
  LOCATION_UPDATE: 'location:update',
  DASHBOARD_UPDATE: 'dashboard:update',
  GEOFENCE_ALERT: 'geofence:alert',
} as const;

// Talkkonnect MQTT topic structure:
//   Command to device:  media/intercom/setup/{deviceId}/deviceRole
//   Status from device: media/intercom/status/{deviceId}/state
export const MQTT_TOPICS = {
  DEVICE_COMMAND: (deviceId: string) => `media/intercom/setup/${deviceId}/deviceRole`,
  DEVICE_STATUS: (deviceId: string) => `media/intercom/status/${deviceId}/state`,
  DEVICE_STATUS_WILDCARD: 'media/intercom/status/+/+',
} as const;

export type DeviceCommand =
  | 'mute'
  | 'unmute'
  | 'channelup'
  | 'channeldown'
  | 'starttransmitting'
  | 'stoptransmitting';

export const VALID_DEVICE_COMMANDS: DeviceCommand[] = [
  'mute',
  'unmute',
  'channelup',
  'channeldown',
  'starttransmitting',
  'stoptransmitting',
];

export const DEVICE_OFFLINE_THRESHOLD_MS = 90_000;
