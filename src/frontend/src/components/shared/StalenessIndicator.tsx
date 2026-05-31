'use client';

import { Chip } from '@mui/material';
import { AccessTime as AccessTimeIcon } from '@mui/icons-material';
import { formatRelativeTime } from '@/lib/cache';

interface StalenessIndicatorProps {
  lastUpdated: number | null;
  loading?: boolean;
}

export function StalenessIndicator({ lastUpdated, loading }: StalenessIndicatorProps) {
  if (lastUpdated === null || loading) return null;

  const age = Date.now() - lastUpdated;

  if (age < 60_000) return null;

  if (age < 300_000) {
    return (
      <Chip
        icon={<AccessTimeIcon fontSize="small" />}
        label={`Last updated ${formatRelativeTime(lastUpdated)}`}
        color="warning"
        size="small"
        variant="outlined"
      />
    );
  }

  if (age < 900_000) {
    return (
      <Chip
        icon={<AccessTimeIcon fontSize="small" />}
        label={`Last updated ${formatRelativeTime(lastUpdated)}`}
        size="small"
        variant="outlined"
        sx={{
          borderColor: 'warning.main',
          color: 'warning.main',
          '& .MuiChip-icon': { color: 'warning.main' },
        }}
      />
    );
  }

  return (
    <Chip
      icon={<AccessTimeIcon fontSize="small" />}
      label={`Last updated ${formatRelativeTime(lastUpdated)}`}
      color="error"
      size="small"
      variant="outlined"
    />
  );
}
