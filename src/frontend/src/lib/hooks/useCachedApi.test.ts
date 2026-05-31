import { renderHook, waitFor, act } from '@testing-library/react';
import { useCachedApi } from './useCachedApi';
import { cacheStore } from '../cache';

jest.mock('../api', () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

import api from '../api';
const mockApiGet = api.get as jest.Mock;

describe('useCachedApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    cacheStore.invalidateByPrefix('GET:');
    mockApiGet.mockResolvedValue({ data: { success: true, data: { id: 1, name: 'test' } } });
    Object.defineProperty(navigator, 'onLine', { value: true, writable: true, configurable: true });
  });

  it('returns loading initially when no cache', () => {
    const { result } = renderHook(() => useCachedApi('/test'));
    expect(result.current.loading).toBe(true);
    expect(result.current.data).toBeUndefined();
    expect(result.current.lastUpdated).toBeNull();
  });

  it('fetches data and returns it on success', async () => {
    const { result } = renderHook(() => useCachedApi('/test'));
    await waitFor(() => {
      expect(result.current.data).toEqual({ id: 1, name: 'test' });
    });
    expect(result.current.loading).toBe(false);
    expect(result.current.isStale).toBe(false);
    expect(result.current.lastUpdated).toBeGreaterThan(0);
  });

  it('returns cached data immediately on subsequent mounts', async () => {
    renderHook(() => useCachedApi('/test'));
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    const { result } = renderHook(() => useCachedApi('/test'));
    expect(result.current.data).toEqual({ id: 1, name: 'test' });
    expect(result.current.loading).toBe(false);
    expect(result.current.lastUpdated).toBeGreaterThan(0);
  });

  it('serves stale data when fetch fails and cache exists', async () => {
    mockApiGet.mockResolvedValueOnce({ data: { success: true, data: { id: 1, name: 'test' } } });
    renderHook(() => useCachedApi('/test'));
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    mockApiGet.mockRejectedValueOnce(new Error('Network error'));
    const { result } = renderHook(() => useCachedApi('/test'));
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.data).toEqual({ id: 1, name: 'test' });
    expect(result.current.error).toBeNull();
  });

  it('sets isStale when TTL expires', async () => {
    mockApiGet.mockResolvedValueOnce({ data: { success: true, data: { id: 1, name: 'test' } } });
    renderHook(() => useCachedApi('/test', { ttl: 1 }));
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    await new Promise((r) => setTimeout(r, 5));

    mockApiGet.mockResolvedValueOnce({ data: { success: true, data: { id: 2, name: 'updated' } } });
    const { result } = renderHook(() => useCachedApi('/test', { ttl: 1 }));
    expect(result.current.data).toEqual({ id: 1, name: 'test' });
    expect(result.current.isStale).toBe(true);
    await waitFor(() => {
      expect(result.current.isStale).toBe(false);
    });
  });

  it('propagates error when no cache exists', async () => {
    mockApiGet.mockRejectedValueOnce(new Error('Network error'));
    const { result } = renderHook(() => useCachedApi('/test'));
    await waitFor(() => {
      expect(result.current.error).toBeTruthy();
    });
    expect(result.current.data).toBeUndefined();
  });

  it('refetch ignores cache and fetches fresh data', async () => {
    mockApiGet.mockResolvedValueOnce({ data: { success: true, data: { id: 1 } } });
    const { result } = renderHook(() => useCachedApi('/test'));
    await waitFor(() => {
      expect(result.current.data).toEqual({ id: 1 });
    });

    mockApiGet.mockResolvedValueOnce({ data: { success: true, data: { id: 2 } } });
    act(() => {
      result.current.refetch();
    });
    await waitFor(() => {
      expect(result.current.data).toEqual({ id: 2 });
    });
  });

  it('skips background fetch when offline on mount', async () => {
    cacheStore.set('GET:/test', [{ id: 99, name: 'cached' }], 60_000);
    Object.defineProperty(navigator, 'onLine', { value: false, writable: true, configurable: true });

    const { result } = renderHook(() => useCachedApi('/test'));
    expect(result.current.data).toEqual([{ id: 99, name: 'cached' }]);
    expect(result.current.loading).toBe(false);
    expect(mockApiGet).not.toHaveBeenCalled();
  });
});
