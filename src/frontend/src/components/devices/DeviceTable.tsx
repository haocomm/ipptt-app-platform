'use client';

import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Typography,
  Tooltip,
  Chip,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Alert,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { DeviceCard } from './DeviceCard';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  Info as InfoIcon,
  ContentCopy as CopyIcon,
  KeyboardArrowUp as ChUpIcon,
  KeyboardArrowDown as ChDownIcon,
} from '@mui/icons-material';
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

interface DeviceTableProps {
  devices: Device[];
  onEdit: (device: Device) => void;
  onDelete: (device: Device) => void;
  onCommand?: (device: Device, command: string) => void;
  isAdmin: boolean;
}

function getPullCommand(device: Device, maskKey = false): string {
  const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const serverUrl = base.replace(':3001', ':3000');
  const key = device.apiKey || 'YOUR_API_KEY';
  const displayKey = maskKey && device.apiKey ? `${device.apiKey.substring(0, 8)}...` : key;
  return `curl -sf "${serverUrl}/api/provision/${device._id}/config.xml?key=${displayKey}" -o /home/talkkonnect/gocode/src/github.com/talkkonnect/talkkonnect/talkkonnect.xml`;
}

export function DeviceTable({ devices, onEdit, onDelete, onCommand, isAdmin }: DeviceTableProps) {
  const isMobile = useIsMobile();
  const [detailDevice, setDetailDevice] = useState<Device | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };

  if (isMobile) {
    return (
      <>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {devices.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No devices registered</Typography>
            </Box>
          ) : (
            devices.map((d) => (
              <DeviceCard
                key={d._id}
                device={d}
                onEdit={onEdit}
                onDelete={onDelete}
                onDetail={setDetailDevice}
                onCommand={onCommand}
                isAdmin={isAdmin}
              />
            ))
          )}
        </Box>
        {/* Device Detail Dialog */}
        <ResponsiveDialog open={!!detailDevice} onClose={() => setDetailDevice(null)} maxWidth="md" fullWidth>
          <DialogTitle>Device Info — {detailDevice?.name}</DialogTitle>
          <DialogContent>
            {copied && <Alert severity="success" sx={{ mb: 2 }}>{copied} copied!</Alert>}

            <Typography variant="subtitle2" sx={{ mt: 1, mb: 0.5 }}>Device ID</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                {detailDevice?._id}
              </Box>
              <Tooltip title="Copy">
                <IconButton size="small" onClick={() => handleCopy(detailDevice?._id || '', 'Device ID')}>
                  <CopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>

            <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>API Key</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>
                {detailDevice?.apiKey
                  ? `${detailDevice.apiKey.substring(0, 8)}${'••••••••'}`
                  : 'Not assigned'}
              </Box>
              {detailDevice?.apiKey && (
                <Tooltip title="Copy full API key">
                  <IconButton size="small" onClick={() => handleCopy(detailDevice.apiKey!, 'API Key')}>
                    <CopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>

            <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>MQTT Credentials</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
              Use these credentials to connect this device to the MQTT broker:
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <Typography variant="caption" sx={{ width: 80 }}>Username:</Typography>
              <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace' }}>
                {detailDevice?.mqttUsername || 'Not assigned'}
              </Box>
              {detailDevice?.mqttUsername && (
                <Tooltip title="Copy">
                  <IconButton size="small" onClick={() => handleCopy(detailDevice.mqttUsername!, 'MQTT Username')}>
                    <CopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="caption" sx={{ width: 80 }}>Password:</Typography>
              <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace' }}>
                {detailDevice?.mqttPassword || 'Not assigned'}
              </Box>
              {detailDevice?.mqttPassword && (
                <Tooltip title="Copy">
                  <IconButton size="small" onClick={() => handleCopy(detailDevice.mqttPassword!, 'MQTT Password')}>
                    <CopyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>

            <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>Pull Config Command</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
              Run this on the Talkkonnect device to pull the latest XML config:
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1.5, borderRadius: 1, fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
                {detailDevice ? getPullCommand(detailDevice, true) : ''}
              </Box>
              <Tooltip title="Copy command (includes full API key)">
                <IconButton size="small" onClick={() => handleCopy(detailDevice ? getPullCommand(detailDevice, false) : '', 'Pull command')}>
                  <CopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>

            <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>Auto-Provision (Cron Job)</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
              Add to crontab to auto-pull config every 5 minutes:
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
              <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1.5, borderRadius: 1, fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
                {detailDevice ? `*/5 * * * * ${getPullCommand(detailDevice, true)} && systemctl restart talkkonnect` : ''}
              </Box>
              <Tooltip title="Copy cron (includes full API key)">
                <IconButton size="small" onClick={() => handleCopy(detailDevice ? `*/5 * * * * ${getPullCommand(detailDevice, false)} && systemctl restart talkkonnect` : '', 'Cron command')}>
                  <CopyIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDetailDevice(null)}>Close</Button>
          </DialogActions>
        </ResponsiveDialog>
      </>
    );
  }

  return (
    <>
    <TableContainer component={Paper} sx={{ bgcolor: 'background.paper' }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell>IP Address</TableCell>
            <TableCell>Type</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Muted</TableCell>
            <TableCell>Signal</TableCell>
            <TableCell>Last Seen</TableCell>
            {isAdmin && <TableCell>Commands</TableCell>}
            {isAdmin && <TableCell align="right">Actions</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {devices.length === 0 ? (
            <TableRow>
              <TableCell colSpan={isAdmin ? 9 : 7} align="center">
                <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                  No devices registered
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            devices.map((d) => (
              <TableRow key={d._id} hover>
                <TableCell>
                  <Typography variant="body2" fontWeight={500}>{d.name}</Typography>
                </TableCell>
                <TableCell>
                  {d.ipAddress ? (
                    <Chip label={d.ipAddress} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
                  ) : '—'}
                </TableCell>
                <TableCell>
                  <Chip label={d.deviceType} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
                </TableCell>
                <TableCell>
                  <DeviceStatusIndicator status={d.status} isMuted={d.isMuted} lastSeen={d.lastSeen} />
                </TableCell>
                <TableCell>
                  <Chip
                    label={d.isMuted ? 'Muted' : 'Active'}
                    size="small"
                    color={d.isMuted ? 'warning' : 'success'}
                    sx={{ height: 22, fontSize: '0.65rem' }}
                  />
                </TableCell>
                <TableCell>
                  {d.linkQuality || d.signalLevel ? (
                    <Tooltip title={`Link: ${d.linkQuality || '—'} | Signal: ${d.signalLevel || '—'}`}>
                      <Chip
                        label={d.signalLevel || d.linkQuality || '—'}
                        size="small"
                        variant="outlined"
                        sx={{ fontFamily: 'monospace', fontSize: '0.7rem', height: 22 }}
                      />
                    </Tooltip>
                  ) : '—'}
                </TableCell>
                <TableCell>
                  {d.lastSeen ? new Date(d.lastSeen).toLocaleString() : 'Never'}
                </TableCell>
                {isAdmin && (
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <Tooltip title="Channel Up">
                        <IconButton size="small" onClick={() => onCommand?.(d, 'channelup')}>
                          <ChUpIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Channel Down">
                        <IconButton size="small" onClick={() => onCommand?.(d, 'channeldown')}>
                          <ChDownIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Start TX">
                        <Chip label="TX" size="small" onClick={() => onCommand?.(d, 'starttransmitting')} color="error" variant="outlined" sx={{ cursor: 'pointer', height: 24, fontSize: '0.65rem' }} />
                      </Tooltip>
                      <Tooltip title="Stop TX">
                        <Chip label="RX" size="small" onClick={() => onCommand?.(d, 'stoptransmitting')} color="success" variant="outlined" sx={{ cursor: 'pointer', height: 24, fontSize: '0.65rem' }} />
                      </Tooltip>
                    </Box>
                  </TableCell>
                )}
                {isAdmin && (
                  <TableCell align="right">
                    <Tooltip title="Device Info & Pull Command">
                      <IconButton size="small" onClick={() => setDetailDevice(d)} color="info">
                        <InfoIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => onEdit(d)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={() => onDelete(d)} color="error">
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>

    {/* Device Detail Dialog */}
    <ResponsiveDialog open={!!detailDevice} onClose={() => setDetailDevice(null)} maxWidth="md" fullWidth>
      <DialogTitle>Device Info — {detailDevice?.name}</DialogTitle>
      <DialogContent>
        {copied && <Alert severity="success" sx={{ mb: 2 }}>{copied} copied!</Alert>}

        <Typography variant="subtitle2" sx={{ mt: 1, mb: 0.5 }}>Device ID</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {detailDevice?._id}
          </Box>
          <Tooltip title="Copy">
            <IconButton size="small" onClick={() => handleCopy(detailDevice?._id || '', 'Device ID')}>
              <CopyIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>API Key</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace', wordBreak: 'break-all' }}>
            {detailDevice?.apiKey
              ? `${detailDevice.apiKey.substring(0, 8)}${'••••••••'}`
              : 'Not assigned'}
          </Box>
          {detailDevice?.apiKey && (
            <Tooltip title="Copy full API key">
              <IconButton size="small" onClick={() => handleCopy(detailDevice.apiKey!, 'API Key')}>
                <CopyIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>MQTT Credentials</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
          Use these credentials to connect this device to the MQTT broker:
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          <Typography variant="caption" sx={{ width: 80 }}>Username:</Typography>
          <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace' }}>
            {detailDevice?.mqttUsername || 'Not assigned'}
          </Box>
          {detailDevice?.mqttUsername && (
            <Tooltip title="Copy">
              <IconButton size="small" onClick={() => handleCopy(detailDevice.mqttUsername!, 'MQTT Username')}>
                <CopyIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="caption" sx={{ width: 80 }}>Password:</Typography>
          <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1, borderRadius: 1, fontSize: '0.8rem', fontFamily: 'monospace' }}>
            {detailDevice?.mqttPassword || 'Not assigned'}
          </Box>
          {detailDevice?.mqttPassword && (
            <Tooltip title="Copy">
              <IconButton size="small" onClick={() => handleCopy(detailDevice.mqttPassword!, 'MQTT Password')}>
                <CopyIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>Pull Config Command</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
          Run this on the Talkkonnect device to pull the latest XML config:
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1.5, borderRadius: 1, fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
            {detailDevice ? getPullCommand(detailDevice, true) : ''}
          </Box>
          <Tooltip title="Copy command (includes full API key)">
            <IconButton size="small" onClick={() => handleCopy(detailDevice ? getPullCommand(detailDevice, false) : '', 'Pull command')}>
              <CopyIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>

        <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>Auto-Provision (Cron Job)</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
          Add to crontab to auto-pull config every 5 minutes:
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          <Box component="code" sx={{ flex: 1, bgcolor: 'background.default', p: 1.5, borderRadius: 1, fontSize: '0.75rem', fontFamily: 'monospace', wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>
            {detailDevice ? `*/5 * * * * ${getPullCommand(detailDevice, true)} && systemctl restart talkkonnect` : ''}
          </Box>
          <Tooltip title="Copy cron (includes full API key)">
            <IconButton size="small" onClick={() => handleCopy(detailDevice ? `*/5 * * * * ${getPullCommand(detailDevice, false)} && systemctl restart talkkonnect` : '', 'Cron command')}>
              <CopyIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setDetailDevice(null)}>Close</Button>
      </DialogActions>
    </ResponsiveDialog>
    </>
  );
}
