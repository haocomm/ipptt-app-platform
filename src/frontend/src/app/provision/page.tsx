'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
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
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  Alert,
  Tabs,
  Tab,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Assignment as AssignIcon,
  History as HistoryIcon,
  ContentCopy as CopyIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { TemplateEditor } from '@/components/provision/TemplateEditor';
import { ConfigHistory } from '@/components/provision/ConfigHistory';
import api from '@/lib/api';

interface Template {
  _id: string;
  name: string;
  templateXml: string;
  variables: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

interface Device {
  _id: string;
  name: string;
  status: string;
  deviceType: string;
  apiKey?: string;
}

interface ConfigVersion {
  _id: string;
  version: number;
  configXml: string;
  templateId?: { _id: string; name: string } | null;
  createdBy?: { _id: string; name: string; email: string } | null;
  createdAt: string;
}

export default function ProvisionPage() {
  const [tab, setTab] = useState(0);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Template editor
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);

  // Assign dialog
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignDeviceId, setAssignDeviceId] = useState('');
  const [assignTemplateId, setAssignTemplateId] = useState('');
  const [assignOverrides, setAssignOverrides] = useState('');

  // History dialog
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyDeviceId, setHistoryDeviceId] = useState<string | null>(null);
  const [historyDeviceName, setHistoryDeviceName] = useState('');
  const [configHistory, setConfigHistory] = useState<ConfigVersion[]>([]);

  // Delete confirm
  const [deleteId, setDeleteId] = useState<string | null>(null);

  // Copy feedback
  const [copied, setCopied] = useState(false);

  const handleCopyPullCommand = async (d: Device) => {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const serverUrl = base.replace(':3001', ':3000');
    const cmd = `curl -sf "${serverUrl}/api/provision/${d._id}/config.xml?key=${d.apiKey || 'YOUR_API_KEY'}" -o /home/talkkonnect/gocode/src/github.com/talkkonnect/talkkonnect/talkkonnect.xml`;
    await navigator.clipboard.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fetchTemplates = useCallback(async () => {
    try {
      const { data } = await api.get('/provision/templates');
      if (data.success) setTemplates(data.data);
    } catch {
      // ignore
    }
  }, []);

  const fetchDevices = useCallback(async () => {
    try {
      const { data } = await api.get('/devices', { params: { limit: 100 } });
      if (data.success) setDevices(data.data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
    fetchDevices();
  }, [fetchTemplates, fetchDevices]);

  const handleSaveTemplate = async (templateData: { name: string; templateXml: string; variables: Record<string, string> }) => {
    setLoading(true);
    setError(null);
    try {
      if (editingTemplate) {
        await api.put(`/provision/templates/${editingTemplate._id}`, templateData);
        setSuccess('Template updated');
      } else {
        await api.post('/provision/templates', templateData);
        setSuccess('Template created');
      }
      setEditorOpen(false);
      setEditingTemplate(null);
      fetchTemplates();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to save template');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!deleteId) return;
    setLoading(true);
    try {
      await api.delete(`/provision/templates/${deleteId}`);
      setSuccess('Template deleted');
      setDeleteId(null);
      fetchTemplates();
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to delete template');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!assignDeviceId || !assignTemplateId) return;
    setLoading(true);
    setError(null);
    try {
      let variableOverrides: Record<string, string> = {};
      if (assignOverrides.trim()) {
        variableOverrides = JSON.parse(assignOverrides);
      }
      await api.post(`/provision/${assignDeviceId}/assign`, {
        templateId: assignTemplateId,
        variableOverrides,
      });
      setSuccess('Template assigned to device');
      setAssignOpen(false);
      setAssignDeviceId('');
      setAssignTemplateId('');
      setAssignOverrides('');
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to assign template');
    } finally {
      setLoading(false);
    }
  };

  const handleShowHistory = async (deviceId: string, deviceName: string) => {
    setHistoryDeviceId(deviceId);
    setHistoryDeviceName(deviceName);
    setHistoryOpen(true);
    try {
      const { data } = await api.get(`/provision/${deviceId}/history`);
      if (data.success) setConfigHistory(data.data);
    } catch {
      setConfigHistory([]);
    }
  };

  const handleRollback = async (version: number) => {
    if (!historyDeviceId) return;
    setLoading(true);
    try {
      await api.post(`/provision/${historyDeviceId}/rollback/${version}`);
      setSuccess(`Rolled back to version ${version}`);
      // Refresh history
      const { data } = await api.get(`/provision/${historyDeviceId}/history`);
      if (data.success) setConfigHistory(data.data);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Rollback failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout title="Auto Provision">
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>{error}</Alert>}
      {success && <Alert severity="success" onClose={() => setSuccess(null)} sx={{ mb: 2 }}>{success}</Alert>}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label="Config Templates" />
          <Tab label="Device Assignments" />
        </Tabs>
      </Box>

      {/* Tab 0: Templates */}
      {tab === 0 && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">Config Templates</Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              size="small"
              onClick={() => { setEditingTemplate(null); setEditorOpen(true); }}
            >
              Create Template
            </Button>
          </Box>

          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Variables</TableCell>
                  <TableCell>Updated</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {templates.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                        No templates yet. Create one to get started.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  templates.map((t) => (
                    <TableRow key={t._id}>
                      <TableCell>{t.name}</TableCell>
                      <TableCell>
                        {t.variables && Object.keys(t.variables).length > 0 ? (
                          Object.keys(t.variables).map((k) => (
                            <Chip key={k} label={k} size="small" sx={{ mr: 0.5, mb: 0.5, height: 20, fontSize: '0.65rem' }} />
                          ))
                        ) : (
                          <Typography variant="caption" color="text.secondary">None</Typography>
                        )}
                      </TableCell>
                      <TableCell>{new Date(t.updatedAt).toLocaleDateString()}</TableCell>
                      <TableCell align="right">
                        <Tooltip title="Edit">
                          <IconButton size="small" onClick={() => { setEditingTemplate(t); setEditorOpen(true); }}>
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => setDeleteId(t._id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {/* Tab 1: Device Assignments */}
      {tab === 1 && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">Device Assignments</Typography>
            <Button
              variant="contained"
              startIcon={<AssignIcon />}
              size="small"
              onClick={() => setAssignOpen(true)}
              disabled={templates.length === 0}
            >
              Assign Template
            </Button>
          </Box>

          {copied && <Alert severity="success" sx={{ mb: 2 }}>Pull command copied to clipboard!</Alert>}

          <TableContainer component={Paper} variant="outlined">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Device</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>API Key</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {devices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                        No devices registered.
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  devices.map((d) => (
                    <TableRow key={d._id}>
                      <TableCell>{d.name}</TableCell>
                      <TableCell>{d.deviceType}</TableCell>
                      <TableCell>
                        <Chip
                          label={d.status}
                          size="small"
                          color={d.status === 'online' ? 'success' : 'error'}
                          sx={{ height: 20, fontSize: '0.65rem' }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.7rem' }}>
                          {d.apiKey ? `${d.apiKey.substring(0, 8)}...` : '—'}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title="Copy Pull Command">
                          <IconButton size="small" onClick={() => handleCopyPullCommand(d)} color="primary">
                            <CopyIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Config History">
                          <IconButton size="small" onClick={() => handleShowHistory(d._id, d.name)}>
                            <HistoryIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {/* Template Editor Dialog */}
      <TemplateEditor
        open={editorOpen}
        onClose={() => { setEditorOpen(false); setEditingTemplate(null); }}
        onSave={handleSaveTemplate}
        initialData={editingTemplate || undefined}
        loading={loading}
      />

      {/* Delete Confirmation */}
      <ResponsiveDialog open={!!deleteId} onClose={() => setDeleteId(null)}>
        <DialogTitle>Delete Template</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to delete this template? This action cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteId(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleDeleteTemplate} disabled={loading}>
            Delete
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Assign Template Dialog */}
      <ResponsiveDialog open={assignOpen} onClose={() => setAssignOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Assign Template to Device</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
            <FormControl size="small" fullWidth required>
              <InputLabel>Device</InputLabel>
              <Select value={assignDeviceId} onChange={(e) => setAssignDeviceId(e.target.value)} label="Device">
                {devices.map((d) => (
                  <MenuItem key={d._id} value={d._id}>{d.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth required>
              <InputLabel>Template</InputLabel>
              <Select value={assignTemplateId} onChange={(e) => setAssignTemplateId(e.target.value)} label="Template">
                {templates.map((t) => (
                  <MenuItem key={t._id} value={t._id}>{t.name}</MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Variable Overrides (JSON)"
              value={assignOverrides}
              onChange={(e) => setAssignOverrides(e.target.value)}
              size="small"
              fullWidth
              multiline
              rows={3}
              placeholder='{"SERVER_ADDRESS": "10.0.0.1", "CHANNEL": "ops"}'
              helperText="Optional JSON object with variable overrides"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleAssign}
            disabled={!assignDeviceId || !assignTemplateId || loading}
          >
            Assign
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Config History Dialog */}
      <ResponsiveDialog open={historyOpen} onClose={() => setHistoryOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Config History — {historyDeviceName}</DialogTitle>
        <DialogContent>
          <ConfigHistory history={configHistory} onRollback={handleRollback} loading={loading} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryOpen(false)}>Close</Button>
        </DialogActions>
      </ResponsiveDialog>
    </DashboardLayout>
  );
}
