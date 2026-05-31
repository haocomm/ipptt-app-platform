'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Card,
  CardContent,
  TextField,
  Button,
  Stack,
  Alert,
  CircularProgress,
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { Save as SaveIcon } from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/lib/auth';
import api from '@/lib/api';

interface ServerConfig {
  maxUsers: number;
  bandwidth: number;
  welcomeMessage: string;
}

interface VServer { id: number; name: string; running: boolean; }

export default function ServerConfigPage() {
  const { isAdmin } = useAuth();
  const [servers, setServers] = useState<VServer[]>([]);
  const [selectedServer, setSelectedServer] = useState<number>(1);
  const [config, setConfig] = useState<ServerConfig>({ maxUsers: 100, bandwidth: 72000, welcomeMessage: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    api.get('/mumble/servers').then(({ data }) => {
      if (data.success && data.data.length > 0) setServers(data.data);
    }).catch(() => {});
  }, []);

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/mumble/server/config?serverId=${selectedServer}`);
      if (data.success) setConfig(data.data);
    } catch {
      setMessage({ type: 'error', text: 'Failed to load server configuration' });
    } finally {
      setLoading(false);
    }
  }, [selectedServer]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const { data } = await api.put(`/mumble/server/config?serverId=${selectedServer}`, config);
      if (data.success) {
        setConfig(data.data);
        setMessage({ type: 'success', text: 'Configuration saved successfully' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to save configuration' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Server Config">
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="Server Config">
      {servers.length > 1 && (
        <Box sx={{ mb: 2 }}>
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel>Server</InputLabel>
            <Select
              value={selectedServer}
              label="Server"
              onChange={(e) => {
                setSelectedServer(Number(e.target.value));
                setMessage(null);
              }}
            >
              {servers.filter(s => s.running).map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name} (ID: {s.id})</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      )}

      {message && (
        <Alert severity={message.type} sx={{ mb: 2 }} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}

      <Card>
        <CardContent>
          <Stack spacing={3}>
            <TextField
              label="Max Users"
              type="number"
              value={config.maxUsers}
              onChange={(e) => setConfig({ ...config, maxUsers: parseInt(e.target.value, 10) || 0 })}
              disabled={!isAdmin}
              fullWidth
              slotProps={{ input: { inputProps: { min: 1, max: 10000 } } }}
              helperText="Maximum number of users that can connect simultaneously"
            />
            <TextField
              label="Bandwidth (bps)"
              type="number"
              value={config.bandwidth}
              onChange={(e) => setConfig({ ...config, bandwidth: parseInt(e.target.value, 10) || 0 })}
              disabled={!isAdmin}
              fullWidth
              slotProps={{ input: { inputProps: { min: 8000, max: 320000 } } }}
              helperText="Maximum bandwidth per user in bits per second"
            />
            <TextField
              label="Welcome Message"
              value={config.welcomeMessage}
              onChange={(e) => setConfig({ ...config, welcomeMessage: e.target.value })}
              disabled={!isAdmin}
              fullWidth
              multiline
              rows={4}
              helperText="HTML message shown to users when they connect"
            />
            {isAdmin && (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button
                  variant="contained"
                  startIcon={saving ? <CircularProgress size={16} /> : <SaveIcon />}
                  onClick={handleSave}
                  disabled={saving}
                >
                  Save Changes
                </Button>
              </Box>
            )}
          </Stack>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
