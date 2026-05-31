'use client';

import { useEffect, useState } from 'react';
import { useSocket } from './useSocket';
import { useCachedApi } from './useCachedApi';

interface Device {
  _id: string;
  name: string;
  ipAddress?: string;
  macAddress?: string;
  deviceType: string;
  status: 'online' | 'offline';
  isMuted: boolean;
  lastSeen?: string;
  traccarId?: number;
  hwInfo?: { cpuTemp?: number; uptime?: number; softwareVersion?: string };
}

interface DeviceStatusUpdate {
  _id: string;
  name?: string;
  status?: 'online' | 'offline';
  isMuted?: boolean;
  lastSeen?: string;
  ipAddress?: string;
  hwInfo?: Device['hwInfo'];
}

export function useDevices() {
  const {
    data: baseDevices,
    loading,
    isStale,
    lastUpdated,
    refetch,
  } = useCachedApi<Device[]>('/devices', {
    params: { limit: 100 },
    ttl: 30_000,
  });

  const [devices, setDevices] = useState<Device[]>([]);

  const { data: statusUpdate } = useSocket<DeviceStatusUpdate>({
    room: 'devices',
    event: 'device:status',
  });

  // Sync base data into local state
  useEffect(() => {
    if (baseDevices) {
      setDevices(baseDevices);
    }
  }, [baseDevices]);

  // Merge real-time updates
  useEffect(() => {
    if (!statusUpdate) return;
    setDevices((prev) =>
      prev.map((d) =>
        d._id === statusUpdate._id
          ? {
              ...d,
              ...(statusUpdate.status !== undefined && { status: statusUpdate.status }),
              ...(statusUpdate.isMuted !== undefined && { isMuted: statusUpdate.isMuted }),
              ...(statusUpdate.lastSeen !== undefined && { lastSeen: statusUpdate.lastSeen }),
              ...(statusUpdate.ipAddress !== undefined && { ipAddress: statusUpdate.ipAddress }),
              ...(statusUpdate.hwInfo !== undefined && { hwInfo: statusUpdate.hwInfo }),
            }
          : d,
      ),
    );
  }, [statusUpdate]);

  return { devices, loading, isStale, lastUpdated, refetch };
}
