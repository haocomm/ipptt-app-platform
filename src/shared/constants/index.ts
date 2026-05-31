export const MQTT_TOPICS = {
  DEVICE_COMMAND_MUTE: (deviceId: string) => `devices/${deviceId}/command/mute`,
  DEVICE_COMMAND_UNMUTE: (deviceId: string) => `devices/${deviceId}/command/unmute`,
  DEVICE_STATUS: (deviceId: string) => `devices/${deviceId}/status`,
  DEVICE_HEARTBEAT: (deviceId: string) => `devices/${deviceId}/heartbeat`,
  DEVICE_STATUS_WILDCARD: 'devices/+/status',
  DEVICE_HEARTBEAT_WILDCARD: 'devices/+/heartbeat',
} as const;

export const SOCKET_ROOMS = {
  LOGS: 'logs',
  DEVICES: 'devices',
  LOCATIONS: 'locations',
  DASHBOARD: 'dashboard',
} as const;

export const SOCKET_EVENTS = {
  LOG_NEW: 'log:new',
  DEVICE_STATUS: 'device:status',
  LOCATION_UPDATE: 'location:update',
  DASHBOARD_UPDATE: 'dashboard:update',
} as const;

export const DEVICE_HEARTBEAT_INTERVAL_MS = 30_000;
export const DEVICE_OFFLINE_THRESHOLD_MS = 90_000;
export const DASHBOARD_REFRESH_INTERVAL_MS = 10_000;
export const LOG_RETENTION_DAYS_DEFAULT = 90;
