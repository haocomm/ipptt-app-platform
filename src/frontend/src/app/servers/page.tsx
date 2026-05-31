'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Box, Button, Card, CardContent, Chip, DialogTitle, DialogContent,
  DialogActions, Grid, IconButton, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import {
  Add as AddIcon,
  PlayArrow as StartIcon,
  Stop as StopIcon,
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  Dns as ServerIcon,
  People as UsersIcon,
  Forum as ChannelsIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import api from '@/lib/api';

interface VirtualServer {
  id: number;
  name: string;
  host: string;
  port: number;
  running: boolean;
  users: number;
  maxUsers: number;
  channels: number;
  uptime: number;
  uptimeHuman: string;
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

export default function ServersPage() {
  const [servers, setServers] = useState<VirtualServer[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VirtualServer | null>(null);
  const [loading, setLoading] = useState(false);

  // Create form state
  const [newName, setNewName] = useState('');
  const [newPort, setNewPort] = useState('');
  const [newMaxUsers, setNewMaxUsers] = useState('100');
  const [newPassword, setNewPassword] = useState('');
  const [newWelcome, setNewWelcome] = useState('');

  const fetchServers = useCallback(async () => {
    try {
      const { data } = await api.get('/mumble/servers');
      if (data.success) setServers(data.data);
    } catch (err) {
      console.error('Failed to fetch servers:', err);
    }
  }, []);

  useEffect(() => {
    fetchServers();
    const interval = setInterval(fetchServers, 10000);
    return () => clearInterval(interval);
  }, [fetchServers]);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const body: any = { name: newName };
      if (newPort) body.port = parseInt(newPort, 10);
      if (newMaxUsers) body.maxUsers = parseInt(newMaxUsers, 10);
      if (newPassword) body.password = newPassword;
      if (newWelcome) body.welcomeText = newWelcome;
      await api.post('/mumble/servers', body);
      setCreateOpen(false);
      setNewName(''); setNewPort(''); setNewMaxUsers('100'); setNewPassword(''); setNewWelcome('');
      fetchServers();
    } finally {
      setLoading(false);
    }
  };

  const handleStart = async (id: number) => {
    try {
      await api.post(`/mumble/servers/${id}/start`);
      fetchServers();
    } catch (err) {
      console.error('Failed to start server:', err);
    }
  };

  const handleStop = async (id: number) => {
    try {
      await api.post(`/mumble/servers/${id}/stop`);
      fetchServers();
    } catch (err) {
      console.error('Failed to stop server:', err);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/mumble/servers/${deleteTarget.id}`);
      setDeleteTarget(null);
      fetchServers();
    } catch (err) {
      console.error('Failed to delete server:', err);
    }
  };

  return (
    <DashboardLayout title="Servers">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="body2" color="text.secondary">
          {servers.length} virtual server{servers.length !== 1 ? 's' : ''} configured
        </Typography>
        <Stack direction="row" spacing={1}>
          <Tooltip title="Refresh">
            <IconButton size="small" onClick={fetchServers}>
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
            Create Server
          </Button>
        </Stack>
      </Box>

      <Grid container spacing={2}>
        {servers.map((server) => (
          <Grid key={server.id} item xs={12} md={6} lg={4}>
            <Card
              variant="outlined"
              sx={{
                borderLeftWidth: 4,
                borderLeftColor: server.running ? 'success.main' : 'text.disabled',
              }}
            >
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <ServerIcon color={server.running ? 'success' : 'disabled'} />
                    <Box>
                      <Typography variant="subtitle1" fontWeight="bold">
                        {server.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        ID: {server.id} | Port: {server.port}
                      </Typography>
                    </Box>
                  </Box>
                  <Chip
                    label={server.running ? 'Running' : 'Stopped'}
                    size="small"
                    color={server.running ? 'success' : 'default'}
                    variant="outlined"
                  />
                </Box>

                <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <UsersIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                    <Typography variant="body2">
                      {server.users} / {server.maxUsers}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <ChannelsIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                    <Typography variant="body2">{server.channels} ch</Typography>
                  </Box>
                  {server.running && (
                    <Typography variant="body2" color="text.secondary">
                      Up: {formatUptime(server.uptime)}
                    </Typography>
                  )}
                </Stack>

                <Stack direction="row" spacing={1}>
                  {server.running ? (
                    <Tooltip title="Stop Server">
                      <Button
                        size="small"
                        variant="outlined"
                        color="warning"
                        startIcon={<StopIcon />}
                        onClick={() => handleStop(server.id)}
                      >
                        Stop
                      </Button>
                    </Tooltip>
                  ) : (
                    <Tooltip title="Start Server">
                      <Button
                        size="small"
                        variant="outlined"
                        color="success"
                        startIcon={<StartIcon />}
                        onClick={() => handleStart(server.id)}
                      >
                        Start
                      </Button>
                    </Tooltip>
                  )}
                  {server.id !== 1 && (
                    <Tooltip title="Delete Server">
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        startIcon={<DeleteIcon />}
                        onClick={() => setDeleteTarget(server)}
                      >
                        Delete
                      </Button>
                    </Tooltip>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Create Server Dialog */}
      <ResponsiveDialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Virtual Server</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Server Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              fullWidth
              required
            />
            <TextField
              label="Port"
              value={newPort}
              onChange={(e) => setNewPort(e.target.value)}
              type="number"
              fullWidth
              helperText="Leave empty for auto-assignment"
            />
            <TextField
              label="Max Users"
              value={newMaxUsers}
              onChange={(e) => setNewMaxUsers(e.target.value)}
              type="number"
              fullWidth
            />
            <TextField
              label="Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              fullWidth
              helperText="Optional — restrict server access"
            />
            <TextField
              label="Welcome Message"
              value={newWelcome}
              onChange={(e) => setNewWelcome(e.target.value)}
              fullWidth
              multiline
              rows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained" disabled={loading || !newName}>
            Create
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Delete Confirm Dialog */}
      <ResponsiveDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete server <strong>{deleteTarget?.name}</strong> (ID: {deleteTarget?.id})?
            This action cannot be undone. All channels and users on this server will be lost.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained">Delete</Button>
        </DialogActions>
      </ResponsiveDialog>
    </DashboardLayout>
  );
}
