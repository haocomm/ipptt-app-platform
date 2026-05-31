'use client';

import { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  Alert,
} from '@mui/material';
import { Save as SaveIcon } from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import api from '@/lib/api';
import { TelegramSettingsCard } from '@/components/settings/TelegramSettingsCard';

export default function SettingsPage() {
  const [retentionDays, setRetentionDays] = useState(90);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get('/settings/log-retention')
      .then(({ data }) => {
        if (data.success) setRetentionDays(data.data.retentionDays);
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const { data } = await api.put('/settings/log-retention', { retentionDays });
      if (data.success) {
        setSuccess(data.data.message);
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to update setting');
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout title="Settings">
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 2 }}>{success}</Alert>}

      <Paper variant="outlined" sx={{ p: 3, maxWidth: 500 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Log Retention</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Event logs older than the retention period will be automatically deleted.
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-end' }}>
          <TextField
            label="Retention (days)"
            type="number"
            size="small"
            value={retentionDays}
            onChange={(e) => setRetentionDays(Math.max(1, parseInt(e.target.value) || 1))}
            slotProps={{ htmlInput: { min: 1, max: 3650 } }}
            sx={{ width: 160 }}
          />
          <Button
            variant="contained"
            size="small"
            startIcon={<SaveIcon />}
            onClick={handleSave}
            disabled={loading}
          >
            {loading ? 'Saving...' : 'Save'}
          </Button>
        </Box>
      </Paper>

      <Box sx={{ mt: 3 }}>
        <TelegramSettingsCard />
      </Box>
    </DashboardLayout>
  );
}
