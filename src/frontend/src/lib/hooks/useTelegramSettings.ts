'use client';

import { useState, useEffect, useCallback } from 'react';
import api from '../api';

export interface TelegramSettingsData {
  configured: boolean;
  lastFour: string | null;
  isEnabled: boolean;
  hasChatId: boolean;
}

interface UseTelegramSettingsReturn {
  config: TelegramSettingsData | null;
  loading: boolean;
  saving: boolean;
  testing: boolean;
  error: string | null;
  success: string | null;
  save: (botToken: string, chatId: string, isEnabled: boolean) => Promise<boolean>;
  testConnection: (botToken: string, chatId: string) => Promise<{ success: boolean; error?: string }>;
  refresh: () => Promise<void>;
  clearFeedback: () => void;
  wasConfigured: boolean;
}

export function useTelegramSettings(): UseTelegramSettingsReturn {
  const [config, setConfig] = useState<TelegramSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Derived from config — true when Telegram was configured at load time
  const wasConfigured = config?.configured ?? false;

  const clearFeedback = useCallback(() => {
    setError(null);
    setSuccess(null);
  }, []);

  const refresh = useCallback(async () => {
    try {
      clearFeedback();
      setLoading(true);
      const { data } = await api.get('/settings/telegram');
      if (data.success) {
        setConfig(data.data);
      }
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to load Telegram settings');
    } finally {
      setLoading(false);
    }
  }, [clearFeedback]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const save = useCallback(async (
    botToken: string,
    chatId: string,
    isEnabled: boolean,
  ): Promise<boolean> => {
    clearFeedback();
    setSaving(true);
    try {
      const { data } = await api.put('/settings/telegram', {
        botToken,
        chatId,
        isEnabled,
      });
      if (data.success) {
        setConfig(data.data);
        setSuccess(data.data.message || 'Settings saved');
        return true;
      }
      return false;
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Failed to save settings');
      return false;
    } finally {
      setSaving(false);
    }
  }, [clearFeedback]);

  const testConnection = useCallback(async (
    botToken: string,
    chatId: string,
  ): Promise<{ success: boolean; error?: string }> => {
    clearFeedback();
    setTesting(true);
    try {
      const { data } = await api.post('/settings/telegram/test', {
        botToken,
        chatId,
      });
      if (data.success) {
        setSuccess(data.data.message);
        return { success: true };
      }
      return { success: false };
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || 'Connection test failed';
      setError(msg);
      return { success: false, error: msg };
    } finally {
      setTesting(false);
    }
  }, [clearFeedback]);

  return {
    config,
    loading,
    saving,
    testing,
    error,
    success,
    save,
    testConnection,
    refresh,
    clearFeedback,
    wasConfigured,
  };
}
