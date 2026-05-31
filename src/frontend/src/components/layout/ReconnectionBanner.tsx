'use client';

import { useEffect, useState, useRef } from 'react';
import { Alert } from '@mui/material';
import { useSocketStatus } from '@/lib/hooks/useSocketStatus';

export function ReconnectionBanner() {
  const { isReconnecting, reconnectAttempt } = useSocketStatus();
  const [showBanner, setShowBanner] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isReconnecting) {
      timerRef.current = setTimeout(() => setShowBanner(true), 3_000);
    } else {
      setShowBanner(false);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [isReconnecting]);

  if (!showBanner) return null;

  return (
    <Alert severity="warning" sx={{ borderRadius: 0 }}>
      Reconnecting{reconnectAttempt > 0 ? ` (attempt ${reconnectAttempt})` : ''}...
    </Alert>
  );
}
