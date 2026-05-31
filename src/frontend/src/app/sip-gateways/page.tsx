'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Tooltip,
  Chip,
  Switch,
  FormControlLabel,
  Alert,
  CircularProgress,
  Divider,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  PlayArrow as StartIcon,
  Stop as StopIcon,
  Refresh as RestartIcon,
  Description as LogIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/lib/auth';
import api from '@/lib/api';

interface SipConfig {
  host: string;
  port: number;
  externalPort: number;
  user: string;
  password: string;
  validUriExpression: string;
  frameLength: number;
  maxCalls: number;
}

interface MumbleConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  channelNameExpression: string;
  autodeaf: boolean;
  opusEncoderBitrate: number;
}

interface AppConfig {
  channel: string;
  pin: string;
}

interface ContainerStatus {
  status: 'running' | 'stopped' | 'not_found' | 'error';
  state?: string;
  startedAt?: string;
}

interface SipGateway {
  _id: string;
  name: string;
  enabled: boolean;
  containerName: string;
  sip: SipConfig;
  mumble: MumbleConfig;
  app: AppConfig;
  containerStatus?: ContainerStatus;
  createdAt: string;
  updatedAt: string;
}

const defaultSip: SipConfig = {
  host: 'sip.linphone.org',
  port: 5060,
  externalPort: 5060,
  user: '',
  password: '',
  validUriExpression: '*@*',
  frameLength: 40,
  maxCalls: 1,
};

const defaultMumble: MumbleConfig = {
  host: 'localhost',
  port: 64738,
  user: '',
  password: '',
  channelNameExpression: '',
  autodeaf: true,
  opusEncoderBitrate: 16000,
};

const defaultApp: AppConfig = {
  channel: '',
  pin: '9999',
};

export default function SipGatewaysPage() {
  const { isAdmin } = useAuth();
  const [gateways, setGateways] = useState<SipGateway[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Form state
  const [formOpen, setFormOpen] = useState(false);
  const [editGateway, setEditGateway] = useState<SipGateway | null>(null);
  const [name, setName] = useState('');
  const [enabled, setEnabled] = useState(true);
  const [sip, setSip] = useState<SipConfig>({ ...defaultSip });
  const [mumble, setMumble] = useState<MumbleConfig>({ ...defaultMumble });
  const [appConfig, setAppConfig] = useState<AppConfig>({ ...defaultApp });

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<SipGateway | null>(null);

  // Logs dialog
  const [logsOpen, setLogsOpen] = useState(false);
  const [logsContent, setLogsContent] = useState('');
  const [logsGateway, setLogsGateway] = useState<SipGateway | null>(null);

  const fetchGateways = useCallback(async () => {
    try {
      const { data } = await api.get('/sip-gateways');
      if (data.success) setGateways(data.data);
    } catch {
      setError('Failed to load SIP gateways');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGateways();
  }, [fetchGateways]);

  useEffect(() => {
    if (success) {
      const t = setTimeout(() => setSuccess(''), 3000);
      return () => clearTimeout(t);
    }
  }, [success]);

  const resetForm = () => {
    setName('');
    setEnabled(true);
    setSip({ ...defaultSip });
    setMumble({ ...defaultMumble });
    setAppConfig({ ...defaultApp });
    setEditGateway(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const handleOpenEdit = (gw: SipGateway) => {
    setEditGateway(gw);
    setName(gw.name);
    setEnabled(gw.enabled);
    setSip({ ...gw.sip, password: '' });
    setMumble({ ...gw.mumble, password: '' });
    setAppConfig({ ...gw.app });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    try {
      setError('');
      const payload: Record<string, unknown> = { name, enabled, sip, mumble, app: appConfig };

      // Don't send empty passwords on edit (keep existing)
      if (editGateway) {
        if (!sip.password) {
          const sipCopy = { ...sip };
          delete (sipCopy as any).password;
          payload.sip = sipCopy;
        }
        if (!mumble.password) {
          const mumbleCopy = { ...mumble };
          delete (mumbleCopy as any).password;
          payload.mumble = mumbleCopy;
        }
        await api.put(`/sip-gateways/${editGateway._id}`, payload);
        setSuccess(`Gateway "${name}" updated`);
      } else {
        await api.post('/sip-gateways', payload);
        setSuccess(`Gateway "${name}" created`);
      }
      setFormOpen(false);
      resetForm();
      fetchGateways();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to save gateway');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/sip-gateways/${deleteTarget._id}`);
      setSuccess(`Gateway "${deleteTarget.name}" deleted`);
      setDeleteTarget(null);
      fetchGateways();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to delete');
    }
  };

  const handleAction = async (gw: SipGateway, action: 'start' | 'stop' | 'restart') => {
    setActionLoading(`${gw._id}-${action}`);
    try {
      await api.post(`/sip-gateways/${gw._id}/${action}`);
      setSuccess(`Gateway "${gw.name}" ${action}ed`);
      fetchGateways();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || `Failed to ${action}`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleViewLogs = async (gw: SipGateway) => {
    setLogsGateway(gw);
    setLogsContent('Loading...');
    setLogsOpen(true);
    try {
      const { data } = await api.get(`/sip-gateways/${gw._id}/logs?tail=200`);
      setLogsContent(data.data.logs || 'No logs available');
    } catch {
      setLogsContent('Failed to load logs');
    }
  };

  const statusColor = (s?: ContainerStatus) => {
    if (!s) return 'default';
    switch (s.status) {
      case 'running': return 'success';
      case 'stopped': return 'warning';
      case 'not_found': return 'default';
      default: return 'error';
    }
  };

  const statusLabel = (s?: ContainerStatus) => {
    if (!s) return 'Unknown';
    switch (s.status) {
      case 'running': return 'Running';
      case 'stopped': return 'Stopped';
      case 'not_found': return 'Not Created';
      default: return 'Error';
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="SIP Gateways">
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="SIP Gateways">
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}

      {isAdmin && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate}>
            Add SIP Gateway
          </Button>
        </Box>
      )}

      <TableContainer component={Paper} sx={{ bgcolor: 'background.paper' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>SIP Host</TableCell>
              <TableCell>SIP Port</TableCell>
              <TableCell>SIP User</TableCell>
              <TableCell>Mumble Host</TableCell>
              <TableCell>Channel</TableCell>
              <TableCell>Status</TableCell>
              {isAdmin && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {gateways.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 8 : 7} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                    No SIP gateways configured
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              gateways.map((gw) => (
                <TableRow key={gw._id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={500}>{gw.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{gw.containerName}</Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={`${gw.sip.host}:${gw.sip.port}`} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
                  </TableCell>
                  <TableCell>
                    <Chip label={gw.sip.externalPort || 5060} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
                  </TableCell>
                  <TableCell>{gw.sip.user}</TableCell>
                  <TableCell>
                    <Chip label={`${gw.mumble.host}:${gw.mumble.port}`} size="small" variant="outlined" sx={{ fontFamily: 'monospace' }} />
                  </TableCell>
                  <TableCell>{gw.app.channel}</TableCell>
                  <TableCell>
                    <Chip
                      label={statusLabel(gw.containerStatus)}
                      size="small"
                      color={statusColor(gw.containerStatus) as any}
                      sx={{ height: 22, fontSize: '0.7rem' }}
                    />
                  </TableCell>
                  {isAdmin && (
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                        {gw.containerStatus?.status === 'running' ? (
                          <>
                            <Tooltip title="Stop">
                              <IconButton
                                size="small"
                                color="warning"
                                onClick={() => handleAction(gw, 'stop')}
                                disabled={actionLoading === `${gw._id}-stop`}
                              >
                                <StopIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Restart">
                              <IconButton
                                size="small"
                                color="info"
                                onClick={() => handleAction(gw, 'restart')}
                                disabled={actionLoading === `${gw._id}-restart`}
                              >
                                <RestartIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        ) : (
                          <Tooltip title="Start">
                            <IconButton
                              size="small"
                              color="success"
                              onClick={() => handleAction(gw, 'start')}
                              disabled={actionLoading === `${gw._id}-start`}
                            >
                              <StartIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="View Logs">
                          <IconButton size="small" onClick={() => handleViewLogs(gw)}>
                            <LogIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => handleOpenEdit(gw)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => setDeleteTarget(gw)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Create/Edit Dialog */}
      <ResponsiveDialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>{editGateway ? 'Edit SIP Gateway' : 'Add SIP Gateway'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {/* General */}
            <TextField label="Gateway Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth required />
            <FormControlLabel control={<Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />} label="Enabled" />

            {/* SIP Section */}
            <Divider><Typography variant="caption" color="text.secondary">SIP Settings</Typography></Divider>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField label="SIP Host" value={sip.host} onChange={(e) => setSip({ ...sip, host: e.target.value })} inputMode="url" required />
              <TextField label="SIP Port" type="number" value={sip.port} onChange={(e) => setSip({ ...sip, port: Number(e.target.value) })} />
              <TextField label="External SIP Port" type="number" value={sip.externalPort} onChange={(e) => setSip({ ...sip, externalPort: Number(e.target.value) })} helperText="Host port mapped for incoming SIP calls (unique per gateway)" />
              <TextField label="SIP User" value={sip.user} onChange={(e) => setSip({ ...sip, user: e.target.value })} required />
              <TextField
                label={editGateway ? 'SIP Password (leave blank to keep)' : 'SIP Password'}
                type="password"
                value={sip.password}
                onChange={(e) => setSip({ ...sip, password: e.target.value })}
                required={!editGateway}
              />
              <TextField label="Valid URI Expression" value={sip.validUriExpression} onChange={(e) => setSip({ ...sip, validUriExpression: e.target.value })} inputMode="url" />
              <TextField label="Frame Length (ms)" type="number" value={sip.frameLength} onChange={(e) => setSip({ ...sip, frameLength: Number(e.target.value) })} />
              <TextField label="Max Calls" type="number" value={sip.maxCalls} onChange={(e) => setSip({ ...sip, maxCalls: Number(e.target.value) })} inputProps={{ min: 1, max: 32 }} />
            </Box>

            {/* Mumble Section */}
            <Divider><Typography variant="caption" color="text.secondary">Mumble Settings</Typography></Divider>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField
                label="Mumble Host"
                value={mumble.host}
                onChange={(e) => setMumble({ ...mumble, host: e.target.value })}
                inputMode="url"
                required
                helperText="Use 'localhost' for internal Mumble server or external IP/hostname"
              />
              <TextField label="Mumble Port" type="number" value={mumble.port} onChange={(e) => setMumble({ ...mumble, port: Number(e.target.value) })} />
              <TextField label="Mumble User" value={mumble.user} onChange={(e) => setMumble({ ...mumble, user: e.target.value })} required />
              <TextField
                label={editGateway ? 'Mumble Password (leave blank to keep)' : 'Mumble Password'}
                type="password"
                value={mumble.password}
                onChange={(e) => setMumble({ ...mumble, password: e.target.value })}
              />
              <TextField label="Channel Name Expression" value={mumble.channelNameExpression} onChange={(e) => setMumble({ ...mumble, channelNameExpression: e.target.value })} required />
              <TextField label="Opus Bitrate (B/s)" type="number" value={mumble.opusEncoderBitrate} onChange={(e) => setMumble({ ...mumble, opusEncoderBitrate: Number(e.target.value) })} />
            </Box>
            <FormControlLabel
              control={<Switch checked={mumble.autodeaf} onChange={(e) => setMumble({ ...mumble, autodeaf: e.target.checked })} />}
              label="Auto-deaf when no SIP connection"
            />

            {/* App Section */}
            <Divider><Typography variant="caption" color="text.secondary">App Settings</Typography></Divider>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <TextField label="Channel" value={appConfig.channel} onChange={(e) => setAppConfig({ ...appConfig, channel: e.target.value })} required />
              <TextField label="Caller PIN" value={appConfig.pin} onChange={(e) => setAppConfig({ ...appConfig, pin: e.target.value })} inputMode="numeric" />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!name || !sip.host || !sip.user || !mumble.host || !mumble.user || !mumble.channelNameExpression || !appConfig.channel}
          >
            {editGateway ? 'Save Changes' : 'Create'}
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Delete Confirmation */}
      <ResponsiveDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Delete SIP gateway <strong>{deleteTarget?.name}</strong>? This will also stop and remove its container.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained">Delete</Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Logs Dialog */}
      <ResponsiveDialog open={logsOpen} onClose={() => setLogsOpen(false)} maxWidth="lg" fullWidth>
        <DialogTitle>Logs — {logsGateway?.name}</DialogTitle>
        <DialogContent>
          <Box
            component="pre"
            sx={{
              bgcolor: '#1e1e1e',
              color: '#d4d4d4',
              p: 2,
              borderRadius: 1,
              fontSize: '0.75rem',
              fontFamily: 'monospace',
              overflow: 'auto',
              maxHeight: 500,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-all',
            }}
          >
            {logsContent}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => logsGateway && handleViewLogs(logsGateway)}>Refresh</Button>
          <Button onClick={() => setLogsOpen(false)}>Close</Button>
        </DialogActions>
      </ResponsiveDialog>
    </DashboardLayout>
  );
}
