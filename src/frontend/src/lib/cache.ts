'use client';

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

const MAX_STORAGE_SIZE = 50 * 1024; // 50KB
const STORAGE_PREFIX = 'ipptt-cache:';

export class CacheStore {
  private cache = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): CacheEntry<T> | null {
    const memEntry = this.cache.get(key);
    if (memEntry) {
      if (Date.now() - memEntry.timestamp < memEntry.ttl) {
        return memEntry as CacheEntry<T>;
      }
      this.cache.delete(key);
    }

    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      if (raw) {
        const entry = JSON.parse(raw) as CacheEntry<T>;
        if (Date.now() - entry.timestamp < entry.ttl) {
          this.cache.set(key, entry as CacheEntry<unknown>);
          return entry;
        }
        localStorage.removeItem(STORAGE_PREFIX + key);
      }
    } catch {
      // localStorage unavailable
    }

    return null;
  }

  peek<T>(key: string): CacheEntry<T> | null {
    const memEntry = this.cache.get(key);
    if (memEntry) return memEntry as CacheEntry<T>;

    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + key);
      if (raw) {
        const entry = JSON.parse(raw) as CacheEntry<T>;
        this.cache.set(key, entry as CacheEntry<unknown>);
        return entry;
      }
    } catch {
      // localStorage unavailable
    }

    return null;
  }

  set<T>(key: string, data: T, ttl: number): void {
    const entry: CacheEntry<T> = { data, timestamp: Date.now(), ttl };
    this.cache.set(key, entry as CacheEntry<unknown>);

    try {
      const json = JSON.stringify(entry);
      if (json.length <= MAX_STORAGE_SIZE) {
        localStorage.setItem(STORAGE_PREFIX + key, json);
      }
    } catch {
      // localStorage full or unavailable — memory-only is fine
    }
  }

  invalidate(key: string): void {
    this.cache.delete(key);
    try {
      localStorage.removeItem(STORAGE_PREFIX + key);
    } catch {
      // ignore
    }
  }

  invalidateByPrefix(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }

    try {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const storageKey = localStorage.key(i);
        if (storageKey?.startsWith(STORAGE_PREFIX + prefix)) {
          localStorage.removeItem(storageKey);
        }
      }
    } catch {
      // ignore
    }
  }
}

export const cacheStore = new CacheStore();

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
