'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '../api';

export interface NotificationPreferences {
  geofenceAlert: boolean;
  deviceOffline: boolean;
  securityAlert: boolean;
  masterDisabled: boolean;
}

const DEFAULT_PREFERENCES: NotificationPreferences = {
  geofenceAlert: true,
  deviceOffline: true,
  securityAlert: true,
  masterDisabled: false,
};

interface UseNotificationPreferencesReturn {
  preferences: NotificationPreferences;
  loading: boolean;
  saving: boolean;
  error: string | null;
  updatePreference: (key: keyof NotificationPreferences, value: boolean) => Promise<void>;
  refetch: () => Promise<void>;
}

export function useNotificationPreferences(): UseNotificationPreferencesReturn {
  const [preferences, setPreferences] = useState<NotificationPreferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setError(null);
      const { data } = await api.get('/notifications/preferences');
      if (data.success) {
        setPreferences(data.data);
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to load notification preferences');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const updatePreference = useCallback(async (key: keyof NotificationPreferences, value: boolean) => {
    setError(null);
    setSaving(true);
    try {
      const { data } = await api.put('/notifications/preferences', { [key]: value });
      if (data.success) {
        // Non-optimistic: update from server response only
        setPreferences(data.data);
      }
    } catch (err: any) {
      // Do NOT revert local state — UI stays at previous known-good state
      setError(err?.response?.data?.error?.message || 'Failed to update preference');
    } finally {
      setSaving(false);
    }
  }, []);

  return { preferences, loading, saving, error, updatePreference, refetch: fetch };
}
