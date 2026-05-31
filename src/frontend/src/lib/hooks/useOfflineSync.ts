'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { offlineQueue } from '../offlineQueue';
import { offlineEvents } from '../offlineEvents';
import api from '../api';
import { registerSwAuthProvider } from '../swAuthProvider';

interface SyncState {
  status: 'idle' | 'syncing' | 'error';
  queuedCount: number;
  lastSyncAttempt: number | null;
}

export function useOfflineSync(): SyncState & { flush: () => Promise<void> } {
  const [state, setState] = useState<SyncState>({
    status: 'idle',
    queuedCount: 0,
    lastSyncAttempt: null,
  });
  const flushingRef = useRef(false);

  const flush = useCallback(async () => {
    if (flushingRef.current) return; // prevent concurrent flushes
    flushingRef.current = true;
    setState(prev => ({ ...prev, status: 'syncing' }));

    try {
      // Use getPending() to retrieve only PENDING + RETRYABLE_ERROR entries
      const entries = await offlineQueue.getPending();
      if (entries.length === 0) {
        setState(prev => ({ ...prev, status: 'idle', queuedCount: 0 }));
        return;
      }

      for (const entry of entries) {
        // State transition 1: PENDING/RETRYABLE_ERROR -> IN_FLIGHT
        await offlineQueue.updateStatus(entry.id, 'IN_FLIGHT');

        try {
          const headers: Record<string, string> = {};
          for (const [k, v] of Object.entries(entry.headers)) {
            headers[k] = v;
          }
          // Attach fresh token — do NOT reuse stored token (JWT may have expired)
          const token = localStorage.getItem('accessToken');
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
          }
          // Ensure idempotency key is set for server-side deduplication
          headers['Idempotency-Key'] = entry.idempotencyKey;

          const response = await api({
            method: entry.method as any,
            url: entry.url,
            data: entry.body ? JSON.parse(entry.body) : undefined,
            headers,
          });

          if (response.status >= 200 && response.status < 300) {
            // State transition 2a: IN_FLIGHT -> SYNCED (success, remove from queue)
            await offlineQueue.remove(entry.id);
          } else {
            // State transition 2b: IN_FLIGHT -> FATAL_ERROR (server error, not retryable)
            await offlineQueue.updateStatus(entry.id, 'FATAL_ERROR', `HTTP ${response.status}`);
            offlineEvents.emit('mutation:failed', { id: entry.id, error: `HTTP ${response.status}` });
          }
        } catch (error: any) {
          if (entry.retryCount >= entry.maxRetries) {
            // State transition 2c: IN_FLIGHT -> DEAD_LETTER (exhausted retries)
            await offlineQueue.updateStatus(entry.id, 'DEAD_LETTER', String(error));
            offlineEvents.emit('mutation:failed', { id: entry.id, error: String(error) });
          } else if (error.response?.status === 409 || error.response?.status === 400) {
            // Non-retryable client errors
            await offlineQueue.updateStatus(entry.id, 'FATAL_ERROR', String(error));
            offlineEvents.emit('mutation:failed', { id: entry.id, error: String(error) });
          } else {
            // State transition 2d: IN_FLIGHT -> RETRYABLE_ERROR (will retry on next flush)
            await offlineQueue.updateStatus(entry.id, 'RETRYABLE_ERROR', String(error));
          }
        }
      }

      const remaining = await offlineQueue.size();
      setState(prev => ({
        ...prev,
        status: remaining > 0 ? 'error' : 'idle',
        queuedCount: remaining,
        lastSyncAttempt: Date.now(),
      }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        status: 'error',
        lastSyncAttempt: Date.now(),
      }));
    } finally {
      flushingRef.current = false;
    }
  }, []);

  useEffect(() => {
    // Layer 3: Boot scan — flush any queued items on mount
    offlineQueue.size().then(count => {
      setState(prev => ({ ...prev, queuedCount: count }));
      if (count > 0) {
        flush();
      }
    });

    // Layer 2: Online event flush
    const handleOnline = () => {
      flush();
    };
    window.addEventListener('online', handleOnline);

    // Register SW auth provider
    const cleanupAuth = registerSwAuthProvider();

    return () => {
      window.removeEventListener('online', handleOnline);
      cleanupAuth();
    };
  }, [flush]);

  // Poll queued count periodically (every 10s)
  useEffect(() => {
    const interval = setInterval(async () => {
      const size = await offlineQueue.size();
      setState(prev => ({ ...prev, queuedCount: size }));
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  return { ...state, flush };
}
