'use client';

import { Box, Tooltip } from '@mui/material';

interface DeviceStatusIndicatorProps {
  status: 'online' | 'offline';
  isMuted: boolean;
  lastSeen?: string;
}

const statusColors: Record<string, string> = {
  online: '#66BB6A',
  offline: '#EF5350',
  muted: '#FFA726',
};

export function DeviceStatusIndicator({ status, isMuted, lastSeen }: DeviceStatusIndicatorProps) {
  const color = isMuted ? statusColors.muted : statusColors[status];
  const label = isMuted ? 'Muted' : status === 'online' ? 'Online' : 'Offline';
  const tooltip = lastSeen
    ? `${label} — Last seen: ${new Date(lastSeen).toLocaleString()}`
    : label;

  return (
    <Tooltip title={tooltip} arrow>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box
          sx={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            bgcolor: color,
            boxShadow: `0 0 6px ${color}`,
          }}
        />
        {label}
      </Box>
    </Tooltip>
  );
}
