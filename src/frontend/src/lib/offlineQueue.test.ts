/**
 * Tests for the OfflineQueue class with 6-state machine.
 * Mocks idb's openDB to avoid real IndexedDB in jest/jsdom.
 */

import { OfflineQueue, QueueEntry, QueueStatus } from './offlineQueue';

// ── Mocks ──────────────────────────────────────────────────────────────────

interface MockStore {
  data: Map<string, QueueEntry>;
  get: jest.Mock;
  add: jest.Mock;
  put: jest.Mock;
  delete: jest.Mock;
  count: jest.Mock;
  clear: jest.Mock;
  index: jest.Mock;
}

interface MockIndex {
  getAll: jest.Mock;
}

let mockStoreData: Map<string, QueueEntry>;
let mockIndexes: Record<string, MockIndex>;

function createMockStore(): MockStore {
  const index: MockIndex = {
    getAll: jest.fn(),
  };
  return {
    data: mockStoreData,
    get: jest.fn(async (id: string) => mockStoreData.get(id) || null),
    add: jest.fn(async (value: QueueEntry) => {
      mockStoreData.set(value.id, value);
      return value.id;
    }),
    put: jest.fn(async (value: QueueEntry) => {
      mockStoreData.set(value.id, value);
    }),
    delete: jest.fn(async (id: string) => {
      mockStoreData.delete(id);
    }),
    count: jest.fn(async () => mockStoreData.size),
    clear: jest.fn(async () => {
      mockStoreData.clear();
    }),
    index: jest.fn((indexName: string) => {
      return mockIndexes[indexName] || index;
    }),
  };
}

jest.mock('idb', () => ({
  openDB: jest.fn(async () => {
    const store = mockStore;
    return {
      transaction: jest.fn(() => ({
        objectStore: jest.fn(() => store),
        done: Promise.resolve(),
      })),
      add: jest.fn((_storeName: string, value: QueueEntry) => store.add(value)),
      get: jest.fn((_storeName: string, id: string) => store.get(id)),
      put: jest.fn((_storeName: string, value: QueueEntry) => store.put(value)),
      delete: jest.fn((_storeName: string, id: string) => store.delete(id)),
      count: jest.fn((_storeName: string) => store.count()),
      clear: jest.fn((_storeName: string) => store.clear()),
      objectStoreNames: { contains: jest.fn(() => true) },
      close: jest.fn(),
    };
  }),
}));

let mockStore: MockStore;

beforeEach(() => {
  mockStoreData = new Map();
  mockIndexes = {
    'by-status': {
      getAll: jest.fn(async (status: QueueStatus) => {
        return Array.from(mockStoreData.values()).filter(
          (e) => e.status === status,
        );
      }),
    },
    'by-created': {
      getAll: jest.fn(async () => Array.from(mockStoreData.values())),
    },
  };
  mockStore = createMockStore();
});

// ── Tests ──────────────────────────────────────────────────────────────────

describe('OfflineQueue', () => {
  let queue: OfflineQueue;

  beforeEach(() => {
    queue = new OfflineQueue();
  });

  // Test 1: enqueue creates entry with PENDING status, correct fields, strips Authorization
  it('enqueue creates entry with PENDING status, correct fields, strips Authorization', async () => {
    const id = await queue.enqueue({
      url: '/devices',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer secret-token',
        'X-Custom': 'value',
      },
      body: JSON.stringify({ name: 'test-device' }),
      idempotencyKey: 'test-key-1',
    });

    expect(id).toBeDefined();
    expect(typeof id).toBe('string');
    expect(id.length).toBeGreaterThan(0);

    const entry = mockStoreData.get(id);
    expect(entry).toBeDefined();
    expect(entry!.status).toBe('PENDING');
    expect(entry!.retryCount).toBe(0);
    expect(entry!.maxRetries).toBe(5);
    expect(entry!.createdAt).toBeGreaterThan(0);
    expect(entry!.updatedAt).toBeGreaterThan(0);
    expect(entry!.headers).not.toHaveProperty('Authorization');
    expect(entry!.headers).not.toHaveProperty('authorization');
    expect(entry!.headers).toHaveProperty('Content-Type');
    expect(entry!.headers).toHaveProperty('X-Custom');
    expect(entry!.idempotencyKey).toBe('test-key-1');
    expect(entry!.url).toBe('/devices');
    expect(entry!.method).toBe('POST');
  });

  // Test 2: getPending returns only PENDING and RETRYABLE_ERROR entries sorted by createdAt
  it('getPending returns only PENDING and RETRYABLE_ERROR entries sorted by createdAt', async () => {
    const now = Date.now();

    // Add entries with various statuses
    const entry1 = await queue.enqueue({
      url: '/devices/1',
      method: 'DELETE',
      headers: {},
      body: null,
      idempotencyKey: 'k1',
    });

    const entry2 = await queue.enqueue({
      url: '/devices/2',
      method: 'PUT',
      headers: {},
      body: JSON.stringify({ name: 'test' }),
      idempotencyKey: 'k2',
    });

    // Manually set entry2 to RETRYABLE_ERROR with an earlier createdAt
    const e2 = mockStoreData.get(entry2)!;
    e2.status = 'RETRYABLE_ERROR';
    e2.createdAt = now - 5000;
    e2.retryCount = 1;
    mockStoreData.set(entry2, e2);

    // Add a SYNCED entry that should NOT appear in getPending
    const entry3 = await queue.enqueue({
      url: '/devices/3',
      method: 'POST',
      headers: {},
      body: JSON.stringify({ name: 'synced' }),
      idempotencyKey: 'k3',
    });
    const e3 = mockStoreData.get(entry3)!;
    e3.status = 'SYNCED';
    mockStoreData.set(entry3, e3);

    // Add a FATAL_ERROR entry that should NOT appear
    const entry4 = await queue.enqueue({
      url: '/devices/4',
      method: 'POST',
      headers: {},
      body: null,
      idempotencyKey: 'k4',
    });
    const e4 = mockStoreData.get(entry4)!;
    e4.status = 'FATAL_ERROR';
    mockStoreData.set(entry4, e4);

    const pending = await queue.getPending();

    // Should only contain PENDING + RETRYABLE_ERROR
    expect(pending.length).toBe(2);

    // First entry should be the RETRYABLE_ERROR one (older createdAt)
    expect(pending[0].id).toBe(entry2);
    expect(pending[0].status).toBe('RETRYABLE_ERROR');

    // Second entry should be the PENDING one
    expect(pending[1].id).toBe(entry1);
    expect(pending[1].status).toBe('PENDING');
  });

  // Test 3: updateStatus transitions PENDING -> IN_FLIGHT, updates updatedAt
  it('updateStatus transitions PENDING -> IN_FLIGHT, updates updatedAt', async () => {
    const id = await queue.enqueue({
      url: '/devices',
      method: 'POST',
      headers: {},
      body: null,
      idempotencyKey: 'k1',
    });

    const before = mockStoreData.get(id)!;
    const beforeUpdatedAt = before.updatedAt;

    // Small delay to ensure timestamp changes
    await new Promise((r) => setTimeout(r, 5));

    await queue.updateStatus(id, 'IN_FLIGHT');

    const after = mockStoreData.get(id)!;
    expect(after.status).toBe('IN_FLIGHT');
    expect(after.updatedAt).toBeGreaterThanOrEqual(beforeUpdatedAt);
    // retryCount should NOT increment for IN_FLIGHT
    expect(after.retryCount).toBe(0);
  });

  // Test 4: updateStatus with RETRYABLE_ERROR increments retryCount
  it('updateStatus with RETRYABLE_ERROR increments retryCount', async () => {
    const id = await queue.enqueue({
      url: '/devices',
      method: 'POST',
      headers: {},
      body: null,
      idempotencyKey: 'k1',
    });

    await queue.updateStatus(id, 'RETRYABLE_ERROR', 'Network timeout');

    const entry = mockStoreData.get(id)!;
    expect(entry.status).toBe('RETRYABLE_ERROR');
    expect(entry.retryCount).toBe(1);
    expect(entry.lastError).toBe('Network timeout');

    // Second retry
    await queue.updateStatus(id, 'RETRYABLE_ERROR', 'Network timeout again');
    expect(mockStoreData.get(id)!.retryCount).toBe(2);
  });

  // Test 5: remove deletes single entry by id
  it('remove deletes single entry by id', async () => {
    const id1 = await queue.enqueue({
      url: '/devices/1',
      method: 'DELETE',
      headers: {},
      body: null,
      idempotencyKey: 'k1',
    });

    const id2 = await queue.enqueue({
      url: '/devices/2',
      method: 'PUT',
      headers: {},
      body: null,
      idempotencyKey: 'k2',
    });

    expect(mockStoreData.size).toBe(2);

    await queue.remove(id1);

    expect(mockStoreData.size).toBe(1);
    expect(mockStoreData.has(id1)).toBe(false);
    expect(mockStoreData.has(id2)).toBe(true);
  });

  // Test 6: size returns total count across all statuses
  it('size returns total count across all statuses', async () => {
    expect(await queue.size()).toBe(0);

    await queue.enqueue({
      url: '/devices/1',
      method: 'DELETE',
      headers: {},
      body: null,
      idempotencyKey: 'k1',
    });

    expect(await queue.size()).toBe(1);

    await queue.enqueue({
      url: '/devices/2',
      method: 'POST',
      headers: {},
      body: null,
      idempotencyKey: 'k2',
    });

    expect(await queue.size()).toBe(2);

    await queue.remove('nonexistent');
    expect(await queue.size()).toBe(2);
  });

  // Test 7: clear removes all entries
  it('clear removes all entries', async () => {
    await queue.enqueue({
      url: '/devices/1',
      method: 'DELETE',
      headers: {},
      body: null,
      idempotencyKey: 'k1',
    });
    await queue.enqueue({
      url: '/devices/2',
      method: 'POST',
      headers: {},
      body: null,
      idempotencyKey: 'k2',
    });
    await queue.enqueue({
      url: '/devices/3',
      method: 'PUT',
      headers: {},
      body: null,
      idempotencyKey: 'k3',
    });

    expect(await queue.size()).toBe(3);

    await queue.clear();

    expect(await queue.size()).toBe(0);
  });
});
