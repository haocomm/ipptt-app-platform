import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig, RuntimeCaching } from "serwist";
import {
  Serwist,
  NetworkOnly,
  StaleWhileRevalidate,
  ExpirationPlugin,
  CacheableResponsePlugin,
  BackgroundSyncQueue,
} from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    precacheController: PrecacheEntry[];
    // Serwist injects __SW_MANIFEST at build time
    __SW_MANIFEST: PrecacheEntry[] | SerwistGlobalConfig;
  }
}

declare const self: ServiceWorkerGlobalScope;

// Custom runtime caching strategies — Serwist constructor uses entry.matcher + entry.handler
// (NOT entry.urlPattern) per Serwist.ts:248 registerCapture(entry.matcher, ...)
const runtimeCaching = [
  ...defaultCache,
  // Socket.IO: pass through, never cache (MUST come before general API rule)
  // Per PITFALLS.md pitfall 2: caching Socket.IO breaks WebSocket transport
  {
    matcher: ({ url }: { url: URL }) => url.pathname.startsWith("/socket.io/"),
    handler: new NetworkOnly(),
  },
  // Auth endpoints: network-only (per PITFALLS.md pitfall 1: stale OAuth tokens cause 401/403)
  {
    matcher: ({ url }: { url: URL }) => url.pathname.startsWith("/api/auth"),
    handler: new NetworkOnly(),
  },
  // WebSocket upgrades: pass through without caching
  {
    matcher: ({ request }: { request: Request }) =>
      request.headers.get("upgrade") === "websocket",
    handler: new NetworkOnly(),
  },
  // API GET responses: stale-while-revalidate, 5 min TTL, max 100 entries
  // Per RESEARCH.md Pattern 2: serves cached data instantly, updates in background
  {
    matcher: ({ url }: { url: URL }) =>
      url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/auth"),
    handler: new StaleWhileRevalidate({
      cacheName: "api-cache",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 100,
          maxAgeSeconds: 300, // 5 minutes
        }),
        new CacheableResponsePlugin({
          statuses: [0, 200],
        }),
      ],
    }),
  },
] as RuntimeCaching[];

/**
 * Requests a fresh JWT access token from the main thread via postMessage MessageChannel.
 * The main thread handler is registered by registerSwAuthProvider() in swAuthProvider.ts.
 * Returns an empty string if no client is available (replay will proceed without auth,
 * server returns 401 which the idempotency middleware handles safely).
 */
async function getAuthTokenFromClient(): Promise<string> {
  try {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (clients.length === 0) return '';

    return new Promise<string>((resolve) => {
      const channel = new MessageChannel();
      const timeout = setTimeout(() => {
        channel.port1.close();
        resolve(''); // Timeout — proceed without auth
      }, 5000);

      channel.port1.onmessage = (event: MessageEvent) => {
        clearTimeout(timeout);
        channel.port1.close();
        if (event.data?.type === 'AUTH_TOKEN') {
          resolve(event.data.token || '');
        } else {
          resolve('');
        }
      };

      clients[0].postMessage({ type: 'REQUEST_AUTH_TOKEN' }, [channel.port2]);
    });
  } catch {
    return '';
  }
}

// Serwist v9 constructor; __SW_MANIFEST must be referenced for webpack plugin
void (self as any).__SW_MANIFEST;

const sw = new Serwist({
  fallbacks: {
    entries: [
      {
        url: "/~offline",
        matcher({ request }: { request: Request }) {
          return request.destination === "document";
        },
      },
    ],
  },
  navigationPreload: true,
  runtimeCaching,
});

// Handle SKIP_WAITING message from main thread (used by update prompt)
// Use self.addEventListener — Serwist.addEventListeners() only registers internal listeners
self.addEventListener("message", (event: ExtendableMessageEvent) => {
  if (event.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// Push notification handler
self.addEventListener("push", (event: PushEvent) => {
  let payload: { title?: string; body?: string; icon?: string; tag?: string; data?: Record<string, unknown> } = {};

  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title ?? "IPPTT";
  const options: NotificationOptions = {
    body: payload.body ?? "",
    icon: payload.icon ?? "/icons/icon-192x192.png",
    tag: payload.tag,
    data: payload.data,
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification click — deep-link to the relevant page
const DEEP_LINK_ROUTES: Record<string, string> = {
  "device:offline": "/devices",
  "security:alert": "/logs",
  "geofence:alert": "/locations",
};

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();

  const pushEvent = (event.notification.data as Record<string, unknown>)?.event as string | undefined;
  const deepLink = (pushEvent && DEEP_LINK_ROUTES[pushEvent]) || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // Focus existing window if already open
      for (const client of clients) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.navigate(deepLink);
          return client.focus();
        }
      }
      // No open window — open new one
      return self.clients.openWindow(deepLink);
    }),
  );
});

// Background Sync Queue for offline mutation queuing
// Queue name is FIXED across all SW versions per the architecture constraint.
const bgSyncQueue = new BackgroundSyncQueue("form-submissions", {
  maxRetentionTime: 60 * 24 * 7, // 7 days (minutes)
  forceSyncFallback: true,
  onSync: async ({ queue }) => {
    const entries = await queue.getAll();

    for (const entry of entries) {
      try {
        const token = await getAuthTokenFromClient();

        const oldRequest = entry.request;
        const newHeaders = new Headers(oldRequest.headers);
        if (token) {
          newHeaders.set('Authorization', `Bearer ${token}`);
        }

        const newRequest = new Request(oldRequest.url, {
          method: oldRequest.method,
          headers: newHeaders,
          body: oldRequest.method !== 'GET' && oldRequest.method !== 'HEAD'
            ? await oldRequest.clone().text()
            : undefined,
        });

        const response = await fetch(newRequest);

        if (!response.ok && response.status >= 500) {
          throw new Error(`Server error: ${response.status}`);
        }
      } catch (error) {
        console.error('[SW:BGSync] Replay failed, will retry:', error);
        throw error;
      }
    }
  },
});

// Fetch interceptor for mutation requests (POST/PUT/DELETE)
async function handleMutationFetch(event: FetchEvent): Promise<Response> {
  const requestForQueue = event.request.clone();

  try {
    const response = await fetch(event.request);
    return response;
  } catch (_error) {
    const headersWithoutAuth = new Headers(requestForQueue.headers);
    headersWithoutAuth.delete('authorization');
    const sanitizedRequest = new Request(requestForQueue.url, {
      method: requestForQueue.method,
      headers: headersWithoutAuth,
      body: requestForQueue.body,
    });

    try {
      await bgSyncQueue.pushRequest({
        request: sanitizedRequest,
        metadata: { timestamp: Date.now() },
      });

      return new Response(
        JSON.stringify({ success: true, queued: true }),
        {
          status: 202,
          statusText: 'Accepted',
          headers: { 'Content-Type': 'application/json' },
        }
      );
    } catch (_queueError) {
      return new Response(
        JSON.stringify({ success: false, error: { message: 'Offline queue full' } }),
        {
          status: 503,
          statusText: 'Service Unavailable',
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }
}

self.addEventListener('fetch', (event: FetchEvent) => {
  const url = new URL(event.request.url);

  if (event.request.method === 'GET' || !url.pathname.startsWith('/api/')) {
    return;
  }

  if (url.pathname.startsWith('/api/auth') || url.pathname.startsWith('/socket.io')) {
    return;
  }

  event.respondWith(handleMutationFetch(event));
});

sw.addEventListeners();

// Register sync event handler for BackgroundSyncQueue
self.addEventListener('sync', (event: SyncEvent) => {
  if (event.tag === 'form-submissions') {
    event.waitUntil(bgSyncQueue.replayRequests());
  }
});
