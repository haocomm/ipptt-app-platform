'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api';
import { cacheStore } from '../cache';

interface UseCachedApiOptions {
  ttl?: number;
  params?: Record<string, unknown>;
  enabled?: boolean;
}

interface UseCachedApiResult<T> {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
  isStale: boolean;
  lastUpdated: number | null;
  refetch: () => void;
}

export function useCachedApi<T>(
  url: string,
  options: UseCachedApiOptions = {}
): UseCachedApiResult<T> {
  const { ttl = 30_000, params, enabled = true } = options;
  const cacheKey = `GET:${url}${params ? JSON.stringify(params) : ''}`;

  const [data, setData] = useState<T | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const mountedRef = useRef(true);

  const fetchData = useCallback(
    async (skipCache = false) => {
      if (!skipCache) {
        const entry = cacheStore.peek<T>(cacheKey);
        if (entry) {
          if (mountedRef.current) {
            setData(entry.data);
            setLastUpdated(entry.timestamp);
            setIsStale(Date.now() - entry.timestamp > entry.ttl);
            setLoading(false);
          }
        }
      }

      if (!enabled) return;

      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      try {
        const response = await api.get(url, { params });
        const result = response.data?.data ?? response.data;

        cacheStore.set(cacheKey, result, ttl);
        if (mountedRef.current) {
          setData(result);
          setLastUpdated(Date.now());
          setIsStale(false);
          setLoading(false);
          setError(null);
        }
      } catch (err) {
        if (mountedRef.current) {
          const existingEntry = cacheStore.peek<T>(cacheKey);
          if (!existingEntry) {
            setError(err instanceof Error ? err : new Error('Failed to fetch'));
          }
          setLoading(false);
        }
      }
    },
    [url, cacheKey, ttl, params, enabled]
  );

  useEffect(() => {
    mountedRef.current = true;
    if (enabled) {
      fetchData();
    }
    return () => {
      mountedRef.current = false;
    };
  }, [fetchData, enabled]);

  const refetch = useCallback(() => {
    fetchData(true);
  }, [fetchData]);

  return { data, loading, error, isStale, lastUpdated, refetch };
}
