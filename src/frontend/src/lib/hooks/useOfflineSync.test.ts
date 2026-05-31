/**
 * Tests for the useOfflineSync hook.
 * Mocks offlineQueue, api, swAuthProvider, and localStorage.
 */

import { renderHook, act } from '@testing-library/react';
import { useOfflineSync } from './useOfflineSync';

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockUpdateStatus = jest.fn();
const mockRemove = jest.fn();
const mockGetPending = jest.fn();
const mockSize = jest.fn();
const mockEnqueue = jest.fn();

jest.mock('../offlineQueue', () => ({
  offlineQueue: {
    getPending: () => mockGetPending(),
    updateStatus: (...args: any[]) => mockUpdateStatus(...args),
    remove: (...args: any[]) => mockRemove(...args),
    size: () => mockSize(),
    enqueue: (...args: any[]) => mockEnqueue(...args),
  },
}));

const mockApi = jest.fn();
jest.mock('../api', () => ({
  __esModule: true,
  default: (...args: any[]) => mockApi(...args),
}));

const mockCleanupAuth = jest.fn();
const mockRegisterSwAuthProvider = jest.fn(() => mockCleanupAuth);
jest.mock('../swAuthProvider', () => ({
  registerSwAuthProvider: () => mockRegisterSwAuthProvider(),
}));

// ── Helpers ────────────────────────────────────────────────────────────────

interface MockEntry {
  id: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  idempotencyKey: string;
  status: string;
  createdAt: number;
  updatedAt: number;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
}

function createMockEntry(overrides: Partial<MockEntry> = {}): MockEntry {
  return {
    id: 'test-id-' + Math.random().toString(36).substring(2, 7),
    url: '/devices',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'test-device' }),
    idempotencyKey: 'ik-' + Math.random().toString(36).substring(2, 7),
    status: 'PENDING',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    retryCount: 0,
    maxRetries: 5,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockCleanupAuth.mockClear();
  mockRegisterSwAuthProvider.mockReturnValue(mockCleanupAuth);

  // Mock localStorage with accessToken
  const store: Record<string, string> = {
    accessToken: 'test-access-token',
  };
  Object.defineProperty(window, 'localStorage', {
    value: {
      getItem: jest.fn((key: string) => store[key] || null),
      setItem: jest.fn((key: string, val: string) => { store[key] = val; }),
      removeItem: jest.fn((key: string) => { delete store[key]; }),
    },
    writable: true,
  });

  // Mock navigator.serviceWorker for registerSwAuthProvider
  Object.defineProperty(navigator, 'serviceWorker', {
    value: {
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      getRegistration: jest.fn(),
    },
    writable: true,
    configurable: true,
  });
});

// ── Tests ──────────────────────────────────────────────────────────────────

describe('useOfflineSync', () => {
  // Test 1: flush replays all PENDING entries with fresh auth token
  it('flush replays all PENDING entries with fresh auth token', async () => {
    const entry = createMockEntry();
    mockGetPending.mockResolvedValue([entry]);
    mockSize.mockResolvedValue(0); // boot scan finds nothing
    mockApi.mockResolvedValue({ status: 200, statusText: 'OK' });

    const { result } = renderHook(() => useOfflineSync());

    // Wait for boot scan to settle
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Manually trigger flush
    await act(async () => {
      await result.current.flush();
    });

    // Verify api was called with fresh auth token and idempotency key
    expect(mockApi).toHaveBeenCalledWith(
      expect.objectContaining({
        method: entry.method,
        url: entry.url,
        headers: expect.objectContaining({
          Authorization: 'Bearer test-access-token',
          'Idempotency-Key': entry.idempotencyKey,
        }),
      }),
    );

    // Verify state transition: PENDING -> IN_FLIGHT -> removed
    expect(mockUpdateStatus).toHaveBeenCalledWith(entry.id, 'IN_FLIGHT');
    expect(mockRemove).toHaveBeenCalledWith(entry.id);
  });

  // Test 2: flush transitions to FATAL_ERROR on 4xx server response
  it('flush transitions to FATAL_ERROR on 4xx server response', async () => {
    const entry = createMockEntry();
    mockGetPending.mockResolvedValue([entry]);
    mockSize.mockResolvedValue(0);
    mockApi.mockResolvedValue({ status: 400, statusText: 'Bad Request' });

    const { result } = renderHook(() => useOfflineSync());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    await act(async () => {
      await result.current.flush();
    });

    // Verify: IN_FLIGHT -> FATAL_ERROR
    expect(mockUpdateStatus).toHaveBeenCalledWith(entry.id, 'IN_FLIGHT');
    expect(mockUpdateStatus).toHaveBeenCalledWith(
      entry.id,
      'FATAL_ERROR',
      'HTTP 400',
    );
  });

  // Test 3: flush transitions to RETRYABLE_ERROR on network error with retries remaining
  it('flush transitions to RETRYABLE_ERROR on network error with retries remaining', async () => {
    const entry = createMockEntry({ retryCount: 2, maxRetries: 5 });
    mockGetPending.mockResolvedValue([entry]);
    mockSize.mockResolvedValue(0);
    // Network error: no response
    mockApi.mockRejectedValue(new Error('Network Error'));

    const { result } = renderHook(() => useOfflineSync());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    await act(async () => {
      await result.current.flush();
    });

    // Verify: IN_FLIGHT -> RETRYABLE_ERROR
    expect(mockUpdateStatus).toHaveBeenCalledWith(entry.id, 'IN_FLIGHT');
    expect(mockUpdateStatus).toHaveBeenCalledWith(
      entry.id,
      'RETRYABLE_ERROR',
      expect.any(String),
    );
  });

  // Test 4: flush transitions to DEAD_LETTER when retryCount >= maxRetries
  it('flush transitions to DEAD_LETTER when retryCount >= maxRetries', async () => {
    const entry = createMockEntry({ retryCount: 5, maxRetries: 5 });
    mockGetPending.mockResolvedValue([entry]);
    mockSize.mockResolvedValue(0);
    mockApi.mockRejectedValue(new Error('Network Error'));

    const { result } = renderHook(() => useOfflineSync());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    await act(async () => {
      await result.current.flush();
    });

    // Verify: IN_FLIGHT -> DEAD_LETTER
    expect(mockUpdateStatus).toHaveBeenCalledWith(entry.id, 'IN_FLIGHT');
    expect(mockUpdateStatus).toHaveBeenCalledWith(
      entry.id,
      'DEAD_LETTER',
      expect.any(String),
    );
  });

  // Test 5: boot scan calls flush on mount if items exist
  it('boot scan calls flush on mount if items exist', async () => {
    const entry = createMockEntry();
    mockSize.mockResolvedValue(1);
    mockGetPending.mockResolvedValue([entry]);
    mockApi.mockResolvedValue({ status: 200, statusText: 'OK' });

    renderHook(() => useOfflineSync());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Verify flush was triggered by boot scan
    expect(mockApi).toHaveBeenCalledTimes(1);
    expect(mockRemove).toHaveBeenCalledWith(entry.id);
  });

  // Test 6: registerSwAuthProvider registers and cleanup on mount/unmount
  it('registers SW auth provider on mount and cleans up on unmount', async () => {
    mockSize.mockResolvedValue(0);
    mockGetPending.mockResolvedValue([]);

    const { unmount } = renderHook(() => useOfflineSync());

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Verify SW auth provider was registered
    expect(mockRegisterSwAuthProvider).toHaveBeenCalledTimes(1);
    expect(mockCleanupAuth).not.toHaveBeenCalled();

    unmount();

    // Verify cleanup on unmount
    expect(mockCleanupAuth).toHaveBeenCalledTimes(1);
  });
});
