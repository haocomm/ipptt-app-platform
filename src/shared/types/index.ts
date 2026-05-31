// === Enums & Constants ===

export const Roles = {
  ADMIN: 'admin',
  USER: 'user',
} as const;
export type Role = (typeof Roles)[keyof typeof Roles];

export const OAuthProviders = {
  GOOGLE: 'google',
  AZURE: 'azure',
  LINE: 'line',
} as const;
export type OAuthProvider = (typeof OAuthProviders)[keyof typeof OAuthProviders];

export const DeviceStatus = {
  ONLINE: 'online',
  OFFLINE: 'offline',
} as const;
export type DeviceStatusType = (typeof DeviceStatus)[keyof typeof DeviceStatus];

export const ActorTypes = {
  MANAGER: 'manager',
  USER: 'user',
  DEVICE: 'device',
  SYSTEM: 'system',
} as const;
export type ActorType = (typeof ActorTypes)[keyof typeof ActorTypes];

export const EventTypes = {
  // Auth
  AUTH_LOGIN: 'auth.login',
  AUTH_LOGOUT: 'auth.logout',
  // Manager
  MANAGER_CREATED: 'manager.created',
  MANAGER_UPDATED: 'manager.updated',
  MANAGER_DELETED: 'manager.deleted',
  // Channel
  CHANNEL_CREATED: 'channel.created',
  CHANNEL_UPDATED: 'channel.updated',
  CHANNEL_DELETED: 'channel.deleted',
  // User
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  USER_JOINED: 'user.joined',
  USER_LEFT: 'user.left',
  USER_KICKED: 'user.kicked',
  USER_MUTED: 'user.muted',
  USER_UNMUTED: 'user.unmuted',
  // Device
  DEVICE_REGISTERED: 'device.registered',
  DEVICE_DELETED: 'device.deleted',
  DEVICE_ONLINE: 'device.online',
  DEVICE_OFFLINE: 'device.offline',
  DEVICE_MUTED: 'device.muted',
  DEVICE_UNMUTED: 'device.unmuted',
  // Config
  CONFIG_CHANGED: 'config.changed',
  PROVISION_ASSIGNED: 'provision.assigned',
  PROVISION_ROLLBACK: 'provision.rollback',
  TEMPLATE_CREATED: 'template.created',
  TEMPLATE_UPDATED: 'template.updated',
  TEMPLATE_DELETED: 'template.deleted',
} as const;
export type EventType = (typeof EventTypes)[keyof typeof EventTypes];

// === Interfaces ===

export interface IManager {
  _id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  role: Role;
  oauthProvider: OAuthProvider;
  oauthId: string;
  createdAt: string;
  updatedAt: string;
}

export interface IUser {
  _id: string;
  mumbleId: number;
  name: string;
  email?: string;
  groups: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IChannel {
  _id: string;
  mumbleId: number;
  name: string;
  description?: string;
  parentId?: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface IDevice {
  _id: string;
  name: string;
  ipAddress?: string;
  macAddress?: string;
  deviceType: string;
  status: DeviceStatusType;
  isMuted: boolean;
  lastSeen?: string;
  traccarId?: number;
  apiKey?: string;
  hwInfo?: {
    cpuTemp?: number;
    uptime?: number;
    softwareVersion?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface IDeviceConfig {
  _id: string;
  deviceId: string;
  configXml: string;
  templateId?: string;
  version: number;
  createdAt: string;
  createdBy: string;
}

export interface IConfigTemplate {
  _id: string;
  name: string;
  templateXml: string;
  variables: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface IEventLog {
  _id: string;
  eventType: EventType;
  actorId?: string;
  actorType?: ActorType;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

export interface IDevicePosition {
  deviceId: string;
  deviceName: string;
  latitude: number;
  longitude: number;
  speed?: number;
  course?: number;
  status: DeviceStatusType;
  timestamp: string;
}

// === API Response Types ===

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
    details?: unknown;
  };
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ServerStatus {
  usersOnline: number;
  uptime: number;
  version: string;
  maxUsers: number;
  registeredUsers: number;
  totalDevices: number;
  mumbleServersOnline: number;
}

export interface ServerConfig {
  maxUsers: number;
  bandwidth: number;
  welcomeMessage: string;
}
