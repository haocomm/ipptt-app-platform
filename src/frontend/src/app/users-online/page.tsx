'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Box,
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
  Alert,
  Button,
  CircularProgress,
} from '@mui/material';
import {
  Refresh as RefreshIcon,
  MicOff as MuteIcon,
  Mic as UnmuteIcon,
  FiberManualRecord as DotIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/lib/auth';
import api from '@/lib/api';

interface OnlineUser {
  session: number;
  userid: number;
  name: string;
  channel: number;
  channelName: string;
  mute: boolean;
  selfMute: boolean;
  deaf: boolean;
  selfDeaf: boolean;
  onlineSecs: number;
  idleSecs: number;
  os: string;
  version: string;
  serverId: number;
  serverName: string;
}

function formatDuration(secs: number): string {
  if (secs < 60) return `${secs}s`;
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

export default function UsersOnlinePage() {
  const { isAdmin } = useAuth();
  const [users, setUsers] = useState<OnlineUser[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const hasFetched = useRef(false);

  const fetchOnlineUsers = useCallback(async () => {
    try {
      if (hasFetched.current) {
        setRefreshing(true);
      }
      const { data } = await api.get('/mumble/users/online');
      if (data.success) {
        setUsers(data.data);
        setError(null);
      }
      hasFetched.current = true;
    } catch {
      if (!hasFetched.current) {
        setError('Failed to fetch online users');
      }
    } finally {
      setInitialLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOnlineUsers();
    const interval = setInterval(fetchOnlineUsers, 10000);
    return () => clearInterval(interval);
  }, [fetchOnlineUsers]);

  // Auto-clear success messages
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  const handleMute = async (u: OnlineUser) => {
    try {
      await api.post(`/mumble/users/${u.userid}/mute?serverId=${u.serverId}`);
      setSuccess(`${u.name} muted`);
      fetchOnlineUsers();
    } catch {
      setError(`Failed to mute ${u.name}`);
    }
  };

  const handleUnmute = async (u: OnlineUser) => {
    try {
      await api.post(`/mumble/users/${u.userid}/unmute?serverId=${u.serverId}`);
      setSuccess(`${u.name} unmuted`);
      fetchOnlineUsers();
    } catch {
      setError(`Failed to unmute ${u.name}`);
    }
  };

  return (
    <DashboardLayout title="Users Online">
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 2 }}>{success}</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="h6">Online Users</Typography>
          <Chip
            icon={<DotIcon sx={{ fontSize: 10 }} />}
            label={`${users.length} online`}
            size="small"
            color="success"
            sx={{ height: 24 }}
          />
        </Box>
        <Button
          variant="outlined"
          size="small"
          startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshIcon />}
          onClick={fetchOnlineUsers}
          disabled={refreshing}
        >
          Refresh
        </Button>
      </Box>

      <Typography variant="caption" color="text.secondary" sx={{ mb: 2, display: 'block' }}>
        Auto-refreshes every 10 seconds
      </Typography>

      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>User</TableCell>
              <TableCell>Server</TableCell>
              <TableCell>Channel</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Online</TableCell>
              <TableCell>Idle</TableCell>
              <TableCell>Client</TableCell>
              {isAdmin && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {initialLoading ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 8 : 7} align="center">
                  <Box sx={{ py: 4, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1 }}>
                    <CircularProgress size={20} />
                    <Typography variant="body2" color="text.secondary">Loading...</Typography>
                  </Box>
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 8 : 7} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                    No users online
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              users.map((u) => {
                const isMuted = u.mute || u.selfMute;
                const isDeaf = u.deaf || u.selfDeaf;
                return (
                  <TableRow key={`${u.serverId}-${u.session}`} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <DotIcon sx={{ fontSize: 10, color: 'success.main' }} />
                        <Typography variant="body2" fontWeight={500}>{u.name}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Chip label={u.serverName} size="small" variant="outlined" sx={{ height: 22, fontSize: '0.7rem' }} />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{u.channelName}</Typography>
                    </TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {isMuted && (
                          <Chip
                            icon={<MuteIcon sx={{ fontSize: 14 }} />}
                            label={u.selfMute ? 'Self-Muted' : 'Muted'}
                            size="small"
                            color="warning"
                            sx={{ height: 22, fontSize: '0.65rem' }}
                          />
                        )}
                        {isDeaf && (
                          <Chip
                            label={u.selfDeaf ? 'Self-Deaf' : 'Deafened'}
                            size="small"
                            color="error"
                            sx={{ height: 22, fontSize: '0.65rem' }}
                          />
                        )}
                        {!isMuted && !isDeaf && (
                          <Chip
                            label="Speaking"
                            size="small"
                            color="success"
                            sx={{ height: 22, fontSize: '0.65rem' }}
                          />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{formatDuration(u.onlineSecs)}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{formatDuration(u.idleSecs)}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="caption" color="text.secondary">
                        {u.os}{u.version ? ` (${u.version})` : ''}
                      </Typography>
                    </TableCell>
                    {isAdmin && (
                      <TableCell align="right">
                        {u.mute ? (
                          <Tooltip title="Unmute">
                            <IconButton size="small" color="success" onClick={() => handleUnmute(u)}>
                              <UnmuteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        ) : (
                          <Tooltip title="Mute">
                            <IconButton size="small" color="warning" onClick={() => handleMute(u)}>
                              <MuteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </DashboardLayout>
  );
}
