'use client';

import React from 'react';
import {
  Dashboard as DashboardIcon,
  Dns as ServersIcon,
  Devices as DeviceIcon,
  Videocam as CctvIcon,
  Forum as ChannelIcon,
  Settings as ServerConfigIcon,
  SupervisorAccount as ManagerIcon,
  People as UserIcon,
  LocationOn as LocationIcon,
  BuildCircle as ProvisionIcon,
  Description as LogIcon,
  Headset as TalkIcon,
  RecordVoiceOver as OnlineIcon,
  Phone as SipIcon,
  Tune as SettingsIcon,
  SurroundSound as MumbleIcon,
  Router as DevicesGroupIcon,
  AdminPanelSettings as SystemIcon,
  SmartToy as AiBotIcon,
} from '@mui/icons-material';

export interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
}

export interface NavGroup {
  label: string;
  icon: React.ReactNode;
  items: NavItem[];
}

export const topItems: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: <DashboardIcon /> },
];

export const navGroups: NavGroup[] = [
  {
    label: 'Mumble Server',
    icon: <MumbleIcon />,
    items: [
      { label: 'Servers', path: '/servers', icon: <ServersIcon /> },
      { label: 'Channels', path: '/channels', icon: <ChannelIcon /> },
      { label: 'Server Config', path: '/server-config', icon: <ServerConfigIcon /> },
      { label: 'Users', path: '/users', icon: <UserIcon /> },
      { label: 'Users Online', path: '/users-online', icon: <OnlineIcon /> },
    ],
  },
  {
    label: 'Devices & GPS',
    icon: <DevicesGroupIcon />,
    items: [
      { label: 'Devices', path: '/devices', icon: <DeviceIcon /> },
      { label: 'Locations', path: '/locations', icon: <LocationIcon /> },
      { label: 'SIP Gateway', path: '/sip-gateways', icon: <SipIcon /> },
      { label: 'CCTV', path: '/cctv', icon: <CctvIcon /> },
      { label: 'AI BOT', path: '/ai-bots', icon: <AiBotIcon /> },
      { label: 'Auto Provision', path: '/provision', icon: <ProvisionIcon /> },
    ],
  },
  {
    label: 'System',
    icon: <SystemIcon />,
    items: [
      { label: 'Managers', path: '/managers', icon: <ManagerIcon /> },
      { label: 'Logging', path: '/logs', icon: <LogIcon /> },
      { label: 'Talk Online', path: '/talk-online', icon: <TalkIcon /> },
      { label: 'Settings', path: '/settings', icon: <SettingsIcon /> },
    ],
  },
];

export const BOTTOM_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: <DashboardIcon /> },
  { label: 'Devices', path: '/devices', icon: <DeviceIcon /> },
  { label: 'Servers', path: '/servers', icon: <ServersIcon /> },
  { label: 'CCTV', path: '/cctv', icon: <CctvIcon /> },
];

export function isItemActive(pathname: string, path: string): boolean {
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(path + '/');
}
