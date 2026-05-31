'use client';

import axios from 'axios';
import { offlineQueue } from './offlineQueue';
import { offlineEvents } from './offlineEvents';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Request interceptor: attach JWT
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Request interceptor: add Idempotency-Key header for state-mutating methods
api.interceptors.request.use((config) => {
  if (config.method && ['post', 'put', 'delete'].includes(config.method)) {
    if (!config.headers['Idempotency-Key']) {
      config.headers['Idempotency-Key'] = crypto.randomUUID();
    }
  }
  return config;
});

// Response interceptor: auto-refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refreshToken');
        if (!refreshToken) throw new Error('No refresh token');

        const { data } = await axios.post('/api/auth/refresh', { refreshToken });

        if (data.success) {
          localStorage.setItem('accessToken', data.data.accessToken);
          localStorage.setItem('refreshToken', data.data.refreshToken);
          originalRequest.headers.Authorization = `Bearer ${data.data.accessToken}`;
          return api(originalRequest);
        }
      } catch {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        if (typeof window !== 'undefined') {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

// Response interceptor: offline queue for state-mutating methods
// Must be registered AFTER the 401 retry interceptor to run second (LIFO for responses)
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    // Only intercept for state-mutating methods
    const method = error.config?.method;
    if (!['post', 'put', 'delete'].includes(method)) {
      return Promise.reject(error);
    }

    // Only intercept on network errors (no response from server)
    // NOT on 4xx/5xx responses from the server
    if (error.response) {
      return Promise.reject(error);
    }

    // Network error (no response) — queue the request
    try {
      const headers: Record<string, string> = {};
      for (const [key, value] of Object.entries(error.config.headers || {})) {
        if (typeof value === 'string' && key.toLowerCase() !== 'authorization') {
          headers[key] = value;
        }
      }

      let body: string | null = null;
      if (error.config.data) {
        body = typeof error.config.data === 'string'
          ? error.config.data
          : JSON.stringify(error.config.data);
      }

      const idempotencyKey = error.config.headers['Idempotency-Key'] as string || crypto.randomUUID();

      await offlineQueue.enqueue({
        url: error.config.url || '/',
        method: method.toUpperCase(),
        headers,
        body,
        idempotencyKey,
      });

      offlineEvents.emit('mutation:queued', undefined);

      // Return synthetic 202 Accepted (component sees success, not error)
      return Promise.resolve({
        status: 202,
        statusText: 'Accepted',
        headers: {},
        config: error.config,
        data: { success: true, queued: true, idempotencyKey },
      });
    } catch (queueError) {
      // If queuing itself fails, reject the original error
      return Promise.reject(error);
    }
  }
);

export default api;
