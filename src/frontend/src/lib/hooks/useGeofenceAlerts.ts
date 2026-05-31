'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { connectSocket, getSocket } from '../socket';
import api from '../api';

export interface GeofenceAlertInterface {
  _id: string;
  traccarEventId: number;
  type: 'geofenceEnter' | 'geofenceExit';
  deviceName: string;
  traccarDeviceId: number;
  geofenceName: string;
  traccarGeofenceId: number;
  latitude: number;
  longitude: number;
  speed: number;
  eventTime: string;
  notified: boolean;
}

const COOLDOWN_MS = 60_000;

interface UseGeofenceAlertsReturn {
  alerts: GeofenceAlertInterface[];
  latestToast: GeofenceAlertInterface | null;
  dismissToast: () => void;
  loading: boolean;
  isConnected: boolean;
}

export function useGeofenceAlerts(): UseGeofenceAlertsReturn {
  const [alerts, setAlerts] = useState<GeofenceAlertInterface[]>([]);
  const [latestToast, setLatestToast] = useState<GeofenceAlertInterface | null>(null);
  const [loading, setLoading] = useState(true);
  const [isConnected, setIsConnected] = useState(false);

  const cooldownMap = useRef<Map<string, number>>(new Map());
  const mountedRef = useRef(true);
  const knownEventIds = useRef<Set<number>>(new Set());
  const latestEventTime = useRef<string | null>(null);

  const dismissToast = useCallback(() => {
    setLatestToast(null);
  }, []);

  const checkCooldown = useCallback((alert: GeofenceAlertInterface): boolean => {
    const key = `${alert.traccarDeviceId}:${alert.traccarGeofenceId}:${alert.type}`;
    const now = Date.now();
    const lastToast = cooldownMap.current.get(key);
    if (lastToast && now - lastToast < COOLDOWN_MS) {
      return false;
    }
    cooldownMap.current.set(key, now);
    return true;
  }, []);

  // Clean stale cooldown entries every 60s
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      for (const [key, timestamp] of cooldownMap.current.entries()) {
        if (now - timestamp >= COOLDOWN_MS) {
          cooldownMap.current.delete(key);
        }
      }
    }, COOLDOWN_MS);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const socket = connectSocket();

    const onConnect = () => {
      if (!mountedRef.current) return;
      setIsConnected(true);
      socket.emit('join', 'alerts');
    };

    const onDisconnect = () => {
      if (!mountedRef.current) return;
      setIsConnected(false);
    };

    const onGeofenceAlert = (payload: GeofenceAlertInterface) => {
      if (!mountedRef.current) return;

      if (!payload || !payload.traccarEventId || !payload.type || !payload.deviceName) {
        return;
      }

      if (knownEventIds.current.has(payload.traccarEventId)) return;
      knownEventIds.current.add(payload.traccarEventId);

      if (payload.eventTime && (!latestEventTime.current || payload.eventTime > latestEventTime.current)) {
        latestEventTime.current = payload.eventTime;
      }

      setAlerts((prev) => [payload, ...prev]);

      if (checkCooldown(payload)) {
        setLatestToast(payload);
      }
    };

    const onReconnect = async () => {
      if (!mountedRef.current || !latestEventTime.current) return;

      try {
        const res = await api.get('/geofences/alerts', {
          params: { since: latestEventTime.current },
        });
        if (!mountedRef.current) return;

        const missed: GeofenceAlertInterface[] = res.data?.data ?? [];
        if (missed.length === 0) return;

        const newAlerts = missed.filter((a) => !knownEventIds.current.has(a.traccarEventId));
        for (const a of newAlerts) {
          knownEventIds.current.add(a.traccarEventId);
          if (a.eventTime && (!latestEventTime.current || a.eventTime > latestEventTime.current)) {
            latestEventTime.current = a.eventTime;
          }
        }

        if (newAlerts.length > 0) {
          setAlerts((prev) => [...newAlerts, ...prev]);
        }
      } catch {
        // Silently ignore catch-up failures
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('geofence:alert', onGeofenceAlert);
    socket.io.on('reconnect', onReconnect);

    if (socket.connected) {
      onConnect();
    }

    setLoading(false);

    return () => {
      mountedRef.current = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('geofence:alert', onGeofenceAlert);
      socket.io.off('reconnect', onReconnect);
      socket.emit('leave', 'alerts');
    };
  }, [checkCooldown]);

  return { alerts, latestToast, dismissToast, loading, isConnected };
}
