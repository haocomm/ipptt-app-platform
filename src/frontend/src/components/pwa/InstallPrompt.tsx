'use client';

import { useEffect, useState } from 'react';
import { Alert, Button, IconButton, Snackbar } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DownloadIcon from '@mui/icons-material/Download';
import { useInstallPrompt } from '@/lib/hooks/useInstallPrompt';

const DISMISS_KEY = 'install-prompt-dismissed';
const ENGAGEMENT_DELAY = 30_000;

export function InstallPrompt() {
  const { canInstall, isInstalled, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!canInstall || isInstalled) return;

    const dismissedAt = localStorage.getItem(DISMISS_KEY);
    if (dismissedAt) {
      const elapsed = Date.now() - parseInt(dismissedAt, 10);
      if (elapsed < 24 * 60 * 60 * 1000) return;
    }

    const timer = setTimeout(() => setOpen(true), ENGAGEMENT_DELAY);
    return () => clearTimeout(timer);
  }, [canInstall, isInstalled]);

  useEffect(() => {
    if (isInstalled) setOpen(false);
  }, [isInstalled]);

  if (!canInstall || isInstalled) return null;

  const handleInstall = async () => {
    await install();
    setOpen(false);
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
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
        severity="info"
        variant="filled"
        icon={<DownloadIcon />}
        action={
          <>
            <Button
              color="inherit"
              size="small"
              startIcon={<DownloadIcon />}
              onClick={handleInstall}
              sx={{ mr: 0.5 }}
            >
              Install App
            </Button>
            <IconButton size="small" color="inherit" onClick={handleDismiss}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </>
        }
      >
        Install IPPTT Dashboard for quick access
      </Alert>
    </Snackbar>
  );
}
