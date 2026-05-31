'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Snackbar, Alert, Button } from '@mui/material';
import { offlineEvents } from '@/lib/offlineEvents';

const QUEUED_DEBOUNCE_MS = 3000;
const QUEUED_DURATION_MS = 4000;
const FAILED_DURATION_MS = 8000;

export function SyncToastProvider({ children }: { children: React.ReactNode }) {
  const [queuedToast, setQueuedToast] = useState(false);
  const [failedToast, setFailedToast] = useState(false);
  const lastQueuedAt = useRef(0);

  const handleQueued = useCallback(() => {
    const now = Date.now();
    if (now - lastQueuedAt.current < QUEUED_DEBOUNCE_MS) return;
    lastQueuedAt.current = now;
    setQueuedToast(true);
  }, []);

  const handleFailed = useCallback(() => {
    setFailedToast(true);
  }, []);

  useEffect(() => {
    const unsubQueued = offlineEvents.on('mutation:queued', handleQueued);
    const unsubFailed = offlineEvents.on('mutation:failed', handleFailed);
    return () => {
      unsubQueued();
      unsubFailed();
    };
  }, [handleQueued, handleFailed]);

  return (
    <>
      {children}
      <Snackbar
        open={queuedToast}
        autoHideDuration={QUEUED_DURATION_MS}
        onClose={() => setQueuedToast(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="info" variant="filled" onClose={() => setQueuedToast(false)}>
          Saved offline — will submit when back online
        </Alert>
      </Snackbar>
      <Snackbar
        open={failedToast}
        autoHideDuration={FAILED_DURATION_MS}
        onClose={() => setFailedToast(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity="error"
          variant="filled"
          onClose={() => setFailedToast(false)}
          action={
            <Button color="inherit" size="small" onClick={() => setFailedToast(false)}>
              Dismiss
            </Button>
          }
        >
          Submission failed
        </Alert>
      </Snackbar>
    </>
  );
}
