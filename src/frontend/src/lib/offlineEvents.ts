type EventMap = {
  'mutation:queued': undefined;
  'mutation:failed': { id: string; error: string };
};

type EventHandler<K extends keyof EventMap> = (payload: EventMap[K]) => void;

const listeners = new Map<keyof EventMap, Set<EventHandler<any>>>();

export const offlineEvents = {
  on<K extends keyof EventMap>(event: K, handler: EventHandler<K>): () => void {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event)!.add(handler);
    return () => listeners.get(event)?.delete(handler);
  },
  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    listeners.get(event)?.forEach(h => h(payload));
  },
  removeAllListeners(): void {
    listeners.clear();
  },
};
