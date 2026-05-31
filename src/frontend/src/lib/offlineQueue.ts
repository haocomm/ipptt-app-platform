'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';

// ── 6-state machine per BS-01 ──────────────────────────────────────────────

export type QueueStatus =
  | 'PENDING'
  | 'IN_FLIGHT'
  | 'SYNCED'
  | 'RETRYABLE_ERROR'
  | 'FATAL_ERROR'
  | 'DEAD_LETTER';

// ── Queue entry interface ──────────────────────────────────────────────────

export interface QueueEntry {
  id: string;
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  idempotencyKey: string;
  status: QueueStatus;
  createdAt: number;
  updatedAt: number;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
}

// ── IndexedDB schema ───────────────────────────────────────────────────────

interface OfflineQueueDB extends DBSchema {
  mutations: {
    key: string;
    value: QueueEntry;
    indexes: {
      'by-status': QueueStatus;
      'by-created': number;
    };
  };
}

const DB_NAME = 'ipptt-offline-queue';
const DB_VERSION = 1;
const STORE_NAME = 'mutations';

// ── OfflineQueue class ─────────────────────────────────────────────────────

export class OfflineQueue {
  private dbPromise: Promise<IDBPDatabase<OfflineQueueDB>> | null = null;

  private getDb(): Promise<IDBPDatabase<OfflineQueueDB>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<OfflineQueueDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('by-status', 'status');
            store.createIndex('by-created', 'createdAt');
          }
        },
      });
    }
    return this.dbPromise;
  }

  async enqueue(
    entry: Omit<
      QueueEntry,
      'id' | 'status' | 'createdAt' | 'updatedAt' | 'retryCount' | 'maxRetries' | 'lastError'
    >,
  ): Promise<string> {
    const db = await this.getDb();
    const id = crypto.randomUUID();
    const now = Date.now();

    // Strip Authorization header before storing
    const headers: Record<string, string> = {};
    for (const [key, value] of Object.entries(entry.headers)) {
      const lower = key.toLowerCase();
      if (lower !== 'authorization') {
        headers[key] = value;
      }
    }

    const queueEntry: QueueEntry = {
      ...entry,
      id,
      headers,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
      retryCount: 0,
      maxRetries: 5,
    };

    await db.add(STORE_NAME, queueEntry);
    return id;
  }

  async getPending(): Promise<QueueEntry[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const statusIndex = store.index('by-status');

    const pendingEntries = await statusIndex.getAll('PENDING');
    const retryableEntries = await statusIndex.getAll('RETRYABLE_ERROR');

    // Merge and sort by createdAt ascending (oldest first)
    const merged = [...pendingEntries, ...retryableEntries];
    merged.sort((a, b) => a.createdAt - b.createdAt);

    return merged;
  }

  async getAll(): Promise<QueueEntry[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);

    const entries = await store.getAll();
    entries.sort((a, b) => a.createdAt - b.createdAt);
    return entries;
  }

  async updateStatus(id: string, status: QueueStatus, error?: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const entry = await store.get(id);
    if (!entry) return;

    entry.status = status;
    entry.updatedAt = Date.now();

    if (status === 'RETRYABLE_ERROR' || status === 'FATAL_ERROR') {
      entry.retryCount += 1;
    }

    if (error !== undefined) {
      entry.lastError = error;
    }

    await store.put(entry);
    await tx.done;
  }

  async remove(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete(STORE_NAME, id);
  }

  async size(): Promise<number> {
    const db = await this.getDb();
    return db.count(STORE_NAME);
  }

  async clear(): Promise<void> {
    const db = await this.getDb();
    await db.clear(STORE_NAME);
  }
}

export const offlineQueue = new OfflineQueue();
