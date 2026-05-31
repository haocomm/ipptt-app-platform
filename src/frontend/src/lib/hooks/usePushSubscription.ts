'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import api from '../api';

interface PushSubscriptionState {
  isSupported: boolean;
  isPermissionGranted: boolean;
  isSubscribed: boolean;
  isLoading: boolean;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
}

export function usePushSubscription(): PushSubscriptionState {
  const [isSupported, setIsSupported] = useState(false);
  const [isPermissionGranted, setIsPermissionGranted] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const vapidKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const supported = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
    setIsSupported(supported);
    if (supported) {
      setIsPermissionGranted(Notification.permission === 'granted');
    }
  }, []);

  const getVapidKey = useCallback(async (): Promise<string | null> => {
    if (vapidKeyRef.current) return vapidKeyRef.current;
    try {
      const { data } = await api.get('/push/vapid-key');
      if (data.success) {
        vapidKeyRef.current = data.data.publicKey;
        return data.data.publicKey;
      }
    } catch {
      // VAPID not configured
    }
    return null;
  }, []);

  const subscribe = useCallback(async () => {
    if (!isSupported || isLoading) return;
    setIsLoading(true);

    try {
      // Request permission if not yet granted
      if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setIsPermissionGranted(false);
          return;
        }
        setIsPermissionGranted(true);
      }

      const vapidKey = await getVapidKey();
      if (!vapidKey) return;

      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: vapidKey,
      });

      const subJson = subscription.toJSON();
      await api.post('/push/subscribe', {
        endpoint: subJson.endpoint,
        keys: subJson.keys,
      });

      setIsSubscribed(true);
    } catch (err) {
      console.error('Push subscription failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, isLoading, getVapidKey]);

  const unsubscribe = useCallback(async () => {
    if (isLoading) return;
    setIsLoading(true);

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const subJson = subscription.toJSON();
        await api.post('/push/unsubscribe', { endpoint: subJson.endpoint });
        await subscription.unsubscribe();
      }
      setIsSubscribed(false);
    } catch (err) {
      console.error('Push unsubscribe failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  // On mount, check if already subscribed
  useEffect(() => {
    if (!isSupported) return;

    (async () => {
      try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        setIsSubscribed(!!subscription);
      } catch {
        // SW not ready yet
      }
    })();
  }, [isSupported]);

  return { isSupported, isPermissionGranted, isSubscribed, isLoading, subscribe, unsubscribe };
}
