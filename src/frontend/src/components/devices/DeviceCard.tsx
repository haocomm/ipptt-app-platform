'use client';

import { Box, Typography, Chip, IconButton, Tooltip } from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Info as InfoIcon,
  KeyboardArrowUp as ChUpIcon,
  KeyboardArrowDown as ChDownIcon,
  Mic as TxIcon,
  MicOff as RxIcon,
} from '@mui/icons-material';
import { MobileCard } from '@/components/shared/MobileCard';
import { DeviceStatusIndicator } from './DeviceStatusIndicator';

interface Device {
  _id: string;
  name: string;
  ipAddress?: string;
  macAddress?: string;
  deviceType: string;
  status: 'online' | 'offline';
  isMuted: boolean;
  lastSeen?: string;
  apiKey?: string;
  mqttUsername?: string;
  mqttPassword?: string;
  linkQuality?: string;
  signalLevel?: string;
}

interface DeviceCardProps {
  device: Device;
  onEdit: (device: Device) => void;
  onDelete: (device: Device) => void;
  onDetail: (device: Device) => void;
  onCommand?: (device: Device, command: string) => void;
  isAdmin: boolean;
}

export function DeviceCard({ device, onEdit, onDelete, onDetail, onCommand, isAdmin }: DeviceCardProps) {
  return (
    <MobileCard
      title={device.name}
      statusChip={
        <DeviceStatusIndicator
          status={device.status}
          isMuted={device.isMuted}
          lastSeen={device.lastSeen}
        />
      }
      actions={
        isAdmin ? (
          <>
            <Tooltip title="Channel Up">
              <IconButton size="small" onClick={() => onCommand?.(device, 'channelup')}>
                <ChUpIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Channel Down">
              <IconButton size="small" onClick={() => onCommand?.(device, 'channeldown')}>
                <ChDownIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Start TX">
              <IconButton size="small" onClick={() => onCommand?.(device, 'starttransmitting')} color="error">
                <TxIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Stop TX">
              <IconButton size="small" onClick={() => onCommand?.(device, 'stoptransmitting')} color="success">
                <RxIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Device Info">
              <IconButton size="small" onClick={() => onDetail(device)} color="info">
                <InfoIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Edit">
              <IconButton size="small" onClick={() => onEdit(device)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete">
              <IconButton size="small" onClick={() => onDelete(device)} color="error">
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </>
        ) : undefined
      }
    >
      {/* Detail field rows */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
        <Typography variant="caption" color="text.secondary">Type</Typography>
        <Chip
          label={device.deviceType}
          size="small"
          variant="outlined"
          sx={{ textTransform: 'capitalize', height: 22 }}
        />
      </Box>

      {device.ipAddress && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
          <Typography variant="caption" color="text.secondary">IP</Typography>
          <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
            {device.ipAddress}
          </Typography>
        </Box>
      )}

      {(device.linkQuality || device.signalLevel) && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
          <Typography variant="caption" color="text.secondary">Signal</Typography>
          <Typography variant="body2">
            {device.signalLevel || device.linkQuality}
          </Typography>
        </Box>
      )}

      {device.lastSeen && (
        <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
          <Typography variant="caption" color="text.secondary">Last Seen</Typography>
          <Typography variant="caption">
            {new Date(device.lastSeen).toLocaleString()}
          </Typography>
        </Box>
      )}
    </MobileCard>
  );
}
