'use client';

/**
 * SW auth token provider.
 * Listens for REQUEST_AUTH_TOKEN messages from the service worker
 * via MessageChannel and responds with the current access token.
 */

export function registerSwAuthProvider(): () => void {
  const handler = (event: MessageEvent) => {
    if (event.data?.type === 'REQUEST_AUTH_TOKEN') {
      const token = localStorage.getItem('accessToken');
      if (event.ports?.[0]) {
        event.ports[0].postMessage({
          type: 'AUTH_TOKEN',
          token: token || '',
        });
      }
    }
  };

  navigator.serviceWorker.addEventListener('message', handler);

  // Return cleanup function
  return () => {
    navigator.serviceWorker.removeEventListener('message', handler);
  };
}
