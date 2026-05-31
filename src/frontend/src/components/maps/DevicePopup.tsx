'use client';

import { Box, Typography, Chip, Link as MuiLink } from '@mui/material';
import Link from 'next/link';

interface DevicePopupProps {
  deviceId: string;
  deviceName: string;
  lat: number;
  lng: number;
  speed: number;
  timestamp: string;
  status: string;
}

export function DevicePopup({ deviceId, deviceName, lat, lng, speed, timestamp, status }: DevicePopupProps) {
  return (
    <Box sx={{ p: 1, minWidth: 200 }}>
      <Typography variant="subtitle2" fontWeight={600} gutterBottom>
        {deviceName}
      </Typography>
      <Chip
        label={status}
        size="small"
        color={status === 'online' ? 'success' : 'error'}
        sx={{ mb: 1, textTransform: 'capitalize' }}
      />
      <Typography variant="caption" display="block" color="text.secondary">
        Lat: {lat.toFixed(6)}, Lng: {lng.toFixed(6)}
      </Typography>
      <Typography variant="caption" display="block" color="text.secondary">
        Speed: {speed.toFixed(1)} km/h
      </Typography>
      <Typography variant="caption" display="block" color="text.secondary">
        Updated: {new Date(timestamp).toLocaleString()}
      </Typography>
      <MuiLink component={Link} href={`/devices`} variant="caption" sx={{ mt: 0.5, display: 'block' }}>
        View device details
      </MuiLink>
    </Box>
  );
}
