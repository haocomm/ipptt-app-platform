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
  Alert,
  CircularProgress,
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
  SmartToy as BotIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/lib/auth';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { AIBotCard } from '@/components/ai-bots/AIBotCard';
import api from '@/lib/api';

interface AiBot {
  _id: string;
  name: string;
  enabled: boolean;
  containerName: string;
  mumbleHost: string;
  mumblePort: number;
  mumbleUser: string;
  mumblePassword: string;
  mumbleChannel: string;
  geminiApiKey: string;
  botPrompt: string;
  sttLanguage: string;
  ttsLanguage: string;
  containerStatus?: {
    status: 'running' | 'stopped' | 'not_found' | 'error';
    state?: string;
    startedAt?: string;
  };
}

const defaultForm = {
  name: '',
  mumbleHost: 'mumble',
  mumblePort: 64738,
  mumbleUser: 'AI-Bot',
  mumblePassword: '',
  mumbleChannel: '',
  geminiApiKey: '',
  botPrompt: 'You are a helpful AI assistant. Answer briefly and politely in Thai.',
  sttLanguage: 'th-TH',
  ttsLanguage: 'th',
};

export default function AIBotsPage() {
  const { isAdmin } = useAuth();
  const [bots, setBots] = useState<AiBot[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editBot, setEditBot] = useState<AiBot | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AiBot | null>(null);
  const [logBot, setLogBot] = useState<AiBot | null>(null);
  const [logs, setLogs] = useState('');
  const [logsLoading, setLogsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(defaultForm);
  const isMobile = useIsMobile();

  const fetchBots = useCallback(async () => {
    try {
      const { data } = await api.get('/ai-bots');
      setBots(data.data);
    } catch {
      setError('Failed to load AI Bots');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBots();
    const interval = setInterval(fetchBots, 10000);
    return () => clearInterval(interval);
  }, [fetchBots]);

  const handleOpenCreate = () => {
    setForm(defaultForm);
    setEditBot(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (bot: AiBot) => {
    setEditBot(bot);
    setForm({
      name: bot.name,
      mumbleHost: bot.mumbleHost,
      mumblePort: bot.mumblePort,
      mumbleUser: bot.mumbleUser,
      mumblePassword: bot.mumblePassword,
      mumbleChannel: bot.mumbleChannel,
      geminiApiKey: bot.geminiApiKey === '••••••••' ? '' : bot.geminiApiKey,
      botPrompt: bot.botPrompt,
      sttLanguage: bot.sttLanguage,
      ttsLanguage: bot.ttsLanguage,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const payload: Record<string, unknown> = { ...form };
      // Don't send empty geminiApiKey on edit (keep existing)
      if (editBot && !payload.geminiApiKey) delete payload.geminiApiKey;

      if (editBot) {
        await api.put(`/ai-bots/${editBot._id}`, payload);
      } else {
        await api.post('/ai-bots', payload);
      }
      setFormOpen(false);
      fetchBots();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to save bot');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/ai-bots/${deleteTarget._id}`);
      setDeleteTarget(null);
      fetchBots();
    } catch {
      setError('Failed to delete bot');
    }
  };

  const handleAction = async (bot: AiBot, action: 'start' | 'stop' | 'restart') => {
    setActionLoading(`${bot._id}-${action}`);
    try {
      await api.post(`/ai-bots/${bot._id}/${action}`);
      fetchBots();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || `Failed to ${action} bot`);
    } finally {
      setActionLoading(null);
    }
  };

  const handleViewLogs = async (bot: AiBot) => {
    setLogBot(bot);
    setLogsLoading(true);
    try {
      const { data } = await api.get(`/ai-bots/${bot._id}/logs?tail=200`);
      setLogs(data.data.logs);
    } catch {
      setLogs('Failed to fetch logs');
    } finally {
      setLogsLoading(false);
    }
  };

  const statusColor = (status?: string) => {
    if (status === 'running') return 'success';
    if (status === 'stopped') return 'warning';
    return 'default';
  };

  if (loading) {
    return (
      <DashboardLayout title="AI BOT">
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title="AI BOT">
      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}

      {isAdmin && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate}>
            Create AI Bot
          </Button>
        </Box>
      )}

      {isMobile ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {bots.length === 0 ? (
            <Box sx={{ p: 3, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No AI Bots configured</Typography>
            </Box>
          ) : (
            bots.map((bot) => (
              <AIBotCard
                key={bot._id}
                bot={bot}
                onStart={(b) => handleAction(b, 'start')}
                onStop={(b) => handleAction(b, 'stop')}
                onRestart={(b) => handleAction(b, 'restart')}
                onLogs={handleViewLogs}
                onEdit={handleOpenEdit}
                onDelete={(b) => setDeleteTarget(b)}
                isAdmin={isAdmin}
                actionLoading={actionLoading}
              />
            ))
          )}
        </Box>
      ) : (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Mumble Server</TableCell>
              <TableCell>Channel</TableCell>
              <TableCell>Bot User</TableCell>
              <TableCell>Status</TableCell>
              {isAdmin && <TableCell>Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {bots.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                    No AI Bots configured
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              bots.map((bot) => (
                <TableRow key={bot._id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <BotIcon fontSize="small" color="primary" />
                      <Typography variant="body2" fontWeight={500}>
                        {bot.name}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={`${bot.mumbleHost}:${bot.mumblePort}`}
                      size="small"
                      variant="outlined"
                      sx={{ fontFamily: 'monospace' }}
                    />
                  </TableCell>
                  <TableCell>{bot.mumbleChannel || '(default)'}</TableCell>
                  <TableCell>{bot.mumbleUser}</TableCell>
                  <TableCell>
                    <Chip
                      label={bot.containerStatus?.status || 'unknown'}
                      size="small"
                      color={statusColor(bot.containerStatus?.status) as any}
                      sx={{ textTransform: 'capitalize' }}
                    />
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <Tooltip title="Start">
                          <IconButton
                            size="small"
                            color="success"
                            onClick={() => handleAction(bot, 'start')}
                            disabled={actionLoading === `${bot._id}-start`}
                          >
                            <StartIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Stop">
                          <IconButton
                            size="small"
                            color="warning"
                            onClick={() => handleAction(bot, 'stop')}
                            disabled={actionLoading === `${bot._id}-stop`}
                          >
                            <StopIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Restart">
                          <IconButton
                            size="small"
                            onClick={() => handleAction(bot, 'restart')}
                            disabled={actionLoading === `${bot._id}-restart`}
                          >
                            <RestartIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Logs">
                          <IconButton size="small" onClick={() => handleViewLogs(bot)}>
                            <LogIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => handleOpenEdit(bot)}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => setDeleteTarget(bot)}>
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
      )}

      {/* Create/Edit Dialog */}
      <ResponsiveDialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editBot ? 'Edit AI Bot' : 'Create AI Bot'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Bot Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              fullWidth
              required
            />
            <TextField
              label="Gemini API Key"
              value={form.geminiApiKey}
              onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
              fullWidth
              required={!editBot}
              placeholder={editBot ? '(leave empty to keep existing)' : ''}
              type="password"
            />
            <TextField
              label="Bot Prompt"
              value={form.botPrompt}
              onChange={(e) => setForm({ ...form, botPrompt: e.target.value })}
              fullWidth
              multiline
              rows={3}
            />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="Mumble Host"
                value={form.mumbleHost}
                onChange={(e) => setForm({ ...form, mumbleHost: e.target.value })}
                fullWidth
              />
              <TextField
                label="Port"
                value={form.mumblePort}
                onChange={(e) => setForm({ ...form, mumblePort: parseInt(e.target.value, 10) || 64738 })}
                sx={{ width: 120 }}
                type="number"
              />
            </Box>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="Bot Username"
                value={form.mumbleUser}
                onChange={(e) => setForm({ ...form, mumbleUser: e.target.value })}
                fullWidth
              />
              <TextField
                label="Password"
                value={form.mumblePassword}
                onChange={(e) => setForm({ ...form, mumblePassword: e.target.value })}
                fullWidth
                type="password"
              />
            </Box>
            <TextField
              label="Target Channel"
              value={form.mumbleChannel}
              onChange={(e) => setForm({ ...form, mumbleChannel: e.target.value })}
              fullWidth
              placeholder="(leave empty for default channel)"
            />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                label="STT Language"
                value={form.sttLanguage}
                onChange={(e) => setForm({ ...form, sttLanguage: e.target.value })}
                fullWidth
                placeholder="th-TH"
              />
              <TextField
                label="TTS Language"
                value={form.ttsLanguage}
                onChange={(e) => setForm({ ...form, ttsLanguage: e.target.value })}
                fullWidth
                placeholder="th"
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!form.name || (!editBot && !form.geminiApiKey)}
          >
            {editBot ? 'Save Changes' : 'Create'}
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Delete Confirmation */}
      <ResponsiveDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete bot <strong>{deleteTarget?.name}</strong>? This will also remove the
            container.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Logs Dialog */}
      <ResponsiveDialog open={!!logBot} onClose={() => setLogBot(null)} maxWidth="md" fullWidth>
        <DialogTitle>Logs — {logBot?.name}</DialogTitle>
        <DialogContent>
          {logsLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : (
            <Box
              component="pre"
              sx={{
                bgcolor: 'background.default',
                p: 2,
                borderRadius: 1,
                fontSize: '0.75rem',
                fontFamily: 'monospace',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                maxHeight: 400,
                overflow: 'auto',
              }}
            >
              {logs || 'No logs available'}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => logBot && handleViewLogs(logBot)}>Refresh</Button>
          <Button onClick={() => setLogBot(null)}>Close</Button>
        </DialogActions>
      </ResponsiveDialog>
    </DashboardLayout>
  );
}
