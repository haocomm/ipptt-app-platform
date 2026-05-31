'use client';

import { useEffect, useState } from 'react';
import { Alert, Button, IconButton, Snackbar } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import { usePushSubscription } from '@/lib/hooks/usePushSubscription';
import { useAuth } from '@/lib/auth';

const DISMISS_KEY = 'push-banner-dismissed';
const PAGE_VIEW_KEY = 'push-banner-page-views';
const FIRST_VISIT_KEY = 'push-banner-first-visit';
const MIN_PAGE_VIEWS = 2;
const MIN_ENGAGEMENT_MS = 60_000;

export function PushPermissionBanner() {
  const { isApproved } = useAuth();
  const { isSupported, isPermissionGranted, isSubscribed, isLoading, subscribe } = usePushSubscription();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isApproved || !isSupported || isPermissionGranted || isSubscribed) return;
    const dismissed = sessionStorage.getItem(DISMISS_KEY);
    if (dismissed) return;

    // Track page views
    const views = parseInt(sessionStorage.getItem(PAGE_VIEW_KEY) || '0', 10) + 1;
    sessionStorage.setItem(PAGE_VIEW_KEY, String(views));

    // Track first visit timestamp
    if (!sessionStorage.getItem(FIRST_VISIT_KEY)) {
      sessionStorage.setItem(FIRST_VISIT_KEY, String(Date.now()));
    }
    const firstVisit = parseInt(sessionStorage.getItem(FIRST_VISIT_KEY)!, 10);
    const elapsed = Date.now() - firstVisit;

    // Show after engagement threshold: 2+ page views OR 60s elapsed
    if (views >= MIN_PAGE_VIEWS || elapsed >= MIN_ENGAGEMENT_MS) {
      setOpen(true);
    } else {
      // Re-check after remaining engagement time
      const remaining = MIN_ENGAGEMENT_MS - elapsed;
      if (remaining > 0) {
        const timer = setTimeout(() => setOpen(true), remaining);
        return () => clearTimeout(timer);
      }
    }
  }, [isApproved, isSupported, isPermissionGranted, isSubscribed]);

  if (!isSupported || isPermissionGranted || isSubscribed) return null;

  const handleEnable = async () => {
    try {
      setError(null);
      await subscribe();
      window.dispatchEvent(new CustomEvent('prefs-auto-open'));
      setOpen(false);
    } catch (err) {
      setError('Failed to enable notifications. Please try again.');
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, '1');
    setOpen(false);
  };

  return (
    <Snackbar
      open={open}
      onClose={handleDismiss}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      sx={{ bottom: { xs: 72, sm: 24 } }}
    >
      <Alert
        severity={error ? 'error' : 'info'}
        variant="filled"
        icon={<NotificationsActiveIcon />}
        action={
          <>
            <Button
              color="inherit"
              size="small"
              disabled={isLoading}
              onClick={handleEnable}
              sx={{ mr: 0.5 }}
            >
              Enable
            </Button>
            <IconButton size="small" color="inherit" onClick={handleDismiss}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </>
        }
      >
        {error ?? 'Enable push notifications for device alerts'}
      </Alert>
    </Snackbar>
  );
}
