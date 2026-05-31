'use client';

import { IconButton, Badge, Tooltip, CircularProgress } from '@mui/material';
import CloudSyncIcon from '@mui/icons-material/CloudSync';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import { useOfflineSync } from '@/lib/hooks/useOfflineSync';

export function SyncStatusBadge() {
  const { status, queuedCount, flush } = useOfflineSync();

  const isSyncing = status === 'syncing';
  const isError = status === 'error';
  const hasPending = queuedCount > 0;

  const tooltipText = isSyncing
    ? 'Syncing...'
    : isError
      ? 'Sync failed — click to retry'
      : hasPending
        ? `${queuedCount} pending — click to sync`
        : 'All synced';

  if (isSyncing) {
    return (
      <Tooltip title={tooltipText}>
        <IconButton color="inherit" size="large" onClick={flush}>
          <CircularProgress size={20} color="inherit" />
        </IconButton>
      </Tooltip>
    );
  }

  if (isError) {
    return (
      <Tooltip title={tooltipText}>
        <IconButton color="inherit" size="large" onClick={flush}>
          <Badge badgeContent="!" color="error">
            <CloudOffIcon />
          </Badge>
        </IconButton>
      </Tooltip>
    );
  }

  return (
    <Tooltip title={tooltipText}>
      <IconButton color="inherit" size="large" onClick={flush}>
        <Badge badgeContent={hasPending ? queuedCount : 0} color="warning" showZero={false}>
          <CloudSyncIcon />
        </Badge>
      </IconButton>
    </Tooltip>
  );
}
