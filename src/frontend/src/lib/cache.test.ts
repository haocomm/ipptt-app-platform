import { CacheStore, cacheStore, formatRelativeTime, type CacheEntry } from './cache';

describe('CacheStore', () => {
  let store: CacheStore;
  let storageMap: Map<string, string>;
  let storage: {
    getItem: jest.Mock;
    setItem: jest.Mock;
    removeItem: jest.Mock;
    length: number;
    key: jest.Mock;
    clear: jest.Mock;
  };

  beforeEach(() => {
    store = new CacheStore();
    storageMap = new Map();

    storage = {
      getItem: jest.fn((key: string) => storageMap.get(key) ?? null),
      setItem: jest.fn((key: string, value: string) => {
        storageMap.set(key, value);
      }),
      removeItem: jest.fn((key: string) => {
        storageMap.delete(key);
      }),
      get length() {
        return storageMap.size;
      },
      key: jest.fn((index: number) => {
        const keys = Array.from(storageMap.keys());
        return keys[index] ?? null;
      }),
      clear: jest.fn(() => storageMap.clear()),
    };

    Object.defineProperty(window, 'localStorage', {
      value: storage,
      writable: true,
    });
  });

  describe('get/set', () => {
    it('returns null when cache is empty', () => {
      expect(store.get('nonexistent')).toBeNull();
    });

    it('stores and retrieves data', () => {
      store.set('key1', { name: 'test' }, 60_000);
      const entry = store.get<{ name: string }>('key1');
      expect(entry).not.toBeNull();
      expect(entry!.data).toEqual({ name: 'test' });
      expect(entry!.timestamp).toBeGreaterThan(0);
      expect(entry!.ttl).toBe(60_000);
    });

    it('persists to localStorage on set', () => {
      store.set('key1', { name: 'test' }, 60_000);
      expect(storage.setItem).toHaveBeenCalled();
      const callArg = storage.setItem.mock.calls[0][1];
      const parsed = JSON.parse(callArg);
      expect(parsed.data).toEqual({ name: 'test' });
      expect(parsed.ttl).toBe(60_000);
    });

    it('returns expired entry as null', () => {
      const entry: CacheEntry<unknown> = {
        data: { name: 'stale' },
        timestamp: Date.now() - 61_000,
        ttl: 60_000,
      };
      storageMap.set('ipptt-cache:stale-key', JSON.stringify(entry));
      expect(store.get('stale-key')).toBeNull();
    });

    it('hydrates from localStorage when memory is empty', () => {
      const entry: CacheEntry<unknown> = {
        data: { name: 'persisted' },
        timestamp: Date.now(),
        ttl: 60_000,
      };
      storageMap.set('ipptt-cache:persisted-key', JSON.stringify(entry));
      const result = store.get<{ name: string }>('persisted-key');
      expect(result).not.toBeNull();
      expect(result!.data).toEqual({ name: 'persisted' });
    });
  });

  describe('quota guard', () => {
    it('skips localStorage for entries exceeding 50KB', () => {
      const largeData = { blob: 'x'.repeat(51 * 1024) };
      store.set('large-key', largeData, 60_000);
      expect(storage.setItem).not.toHaveBeenCalled();
      const entry = store.get<typeof largeData>('large-key');
      expect(entry).not.toBeNull();
    });
  });

  describe('invalidate', () => {
    it('removes entry from memory and localStorage', () => {
      store.set('key1', { name: 'test' }, 60_000);
      store.invalidate('key1');
      expect(store.get('key1')).toBeNull();
      expect(storage.removeItem).toHaveBeenCalledWith('ipptt-cache:key1');
    });
  });

  describe('invalidateByPrefix', () => {
    it('removes all matching keys from memory', () => {
      store.set('devices:1', { id: 1 }, 60_000);
      store.set('devices:2', { id: 2 }, 60_000);
      store.set('locations:1', { id: 3 }, 60_000);

      store.invalidateByPrefix('devices:');

      expect(store.get('devices:1')).toBeNull();
      expect(store.get('devices:2')).toBeNull();
      expect(store.get('locations:1')).not.toBeNull();
    });

    it('removes matching keys from localStorage', () => {
      storageMap.set('ipptt-cache:devices:1', JSON.stringify({ data: { id: 1 }, timestamp: Date.now(), ttl: 60_000 }));
      storageMap.set('other-key', 'should-not-be-removed');
      storageMap.set('ipptt-cache:devices:2', JSON.stringify({ data: { id: 2 }, timestamp: Date.now(), ttl: 60_000 }));

      store.invalidateByPrefix('devices:');

      expect(storageMap.has('ipptt-cache:devices:1')).toBe(false);
      expect(storageMap.has('ipptt-cache:devices:2')).toBe(false);
      expect(storageMap.has('other-key')).toBe(true);
    });
  });

  describe('singleton', () => {
    it('cacheStore is an instance of CacheStore', () => {
      expect(cacheStore).toBeInstanceOf(CacheStore);
    });
  });
});

describe('formatRelativeTime', () => {
  it('returns seconds for under 60s', () => {
    const now = Date.now();
    const result = formatRelativeTime(now - 30_000);
    expect(result).toMatch(/^\d+s ago$/);
  });

  it('returns minutes for under 60m', () => {
    const now = Date.now();
    const result = formatRelativeTime(now - 120_000);
    expect(result).toMatch(/^\d+m ago$/);
  });

  it('returns hours for under 24h', () => {
    const now = Date.now();
    const result = formatRelativeTime(now - 3_600_000 * 5);
    expect(result).toMatch(/^\d+h \d+m ago$/);
  });

  it('returns days for 24h+', () => {
    const now = Date.now();
    const result = formatRelativeTime(now - 86_400_000 * 3);
    expect(result).toMatch(/^\d+d ago$/);
  });
});
