'use client';

import { Box, Typography } from '@mui/material';

interface DeviceMarkerProps {
  deviceName: string;
  status: string;
  isRecent?: boolean;
}

export function DeviceMarker({ deviceName, status, isRecent }: DeviceMarkerProps) {
  const color = status === 'online' ? '#66BB6A' : '#EF5350';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', cursor: 'pointer' }}>
      <Box
        sx={{
          width: 14,
          height: 14,
          borderRadius: '50%',
          bgcolor: color,
          border: '2px solid white',
          boxShadow: `0 0 8px ${color}`,
          animation: isRecent ? 'pulse 1.5s infinite' : 'none',
          '@keyframes pulse': {
            '0%': { boxShadow: `0 0 4px ${color}` },
            '50%': { boxShadow: `0 0 16px ${color}` },
            '100%': { boxShadow: `0 0 4px ${color}` },
          },
        }}
      />
      <Typography
        variant="caption"
        sx={{
          mt: 0.5,
          px: 0.5,
          bgcolor: 'rgba(0,0,0,0.7)',
          borderRadius: 0.5,
          color: 'white',
          fontSize: '0.65rem',
          whiteSpace: 'nowrap',
        }}
      >
        {deviceName}
      </Typography>
    </Box>
  );
}
