'use client';

import { useEffect, useState } from 'react';
import { useSocket } from './useSocket';
import { useCachedApi } from './useCachedApi';

export interface DevicePosition {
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

export function useLocations() {
  const {
    data: basePositions,
    loading,
    isStale,
    lastUpdated,
    refetch,
  } = useCachedApi<DevicePosition[]>('/locations', { ttl: 10_000 });

  const [positions, setPositions] = useState<DevicePosition[]>([]);

  const { data: locationUpdate } = useSocket<DevicePosition>({
    room: 'locations',
    event: 'location:update',
  });

  // Sync base data into local state
  useEffect(() => {
    if (basePositions) {
      setPositions(basePositions);
    }
  }, [basePositions]);

  // Polling every 10s
  useEffect(() => {
    const interval = setInterval(refetch, 10_000);
    return () => clearInterval(interval);
  }, [refetch]);

  // Merge real-time updates
  useEffect(() => {
    if (!locationUpdate) return;
    setPositions((prev) => {
      const idx = prev.findIndex((p) => p.deviceId === locationUpdate.deviceId);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = locationUpdate;
        return updated;
      }
      return [...prev, locationUpdate];
    });
  }, [locationUpdate]);

  return { positions, loading, isStale, lastUpdated, refetch };
}
