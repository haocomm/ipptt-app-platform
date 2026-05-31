'use client';

import { useState } from 'react';
import {
  Box,
  Button,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Stack,
  Typography,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import { Add as AddIcon } from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeviceTable } from '@/components/devices/DeviceTable';
import { StalenessIndicator } from '@/components/shared/StalenessIndicator';
import { useDevices } from '@/lib/hooks/useDevices';
import { useAuth } from '@/lib/auth';
import api from '@/lib/api';

interface Device {
  _id: string;
  name: string;
  ipAddress?: string;
  macAddress?: string;
  deviceType: string;
  status: 'online' | 'offline';
  isMuted: boolean;
  lastSeen?: string;
  mqttUsername?: string;
  mqttPassword?: string;
  linkQuality?: string;
  signalLevel?: string;
}

export default function DevicesPage() {
  const { isAdmin } = useAuth();
  const { devices, loading, isStale, lastUpdated, refetch } = useDevices();
  const [formOpen, setFormOpen] = useState(false);
  const [editDevice, setEditDevice] = useState<Device | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Device | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [macAddress, setMacAddress] = useState('');
  const [deviceType, setDeviceType] = useState('talkkonnect');

  const resetForm = () => {
    setName('');
    setIpAddress('');
    setMacAddress('');
    setDeviceType('talkkonnect');
    setEditDevice(null);
  };

  const handleOpenCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const handleOpenEdit = (d: Device) => {
    setEditDevice(d);
    setName(d.name);
    setIpAddress(d.ipAddress ?? '');
    setMacAddress(d.macAddress ?? '');
    setDeviceType(d.deviceType);
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    const payload: Record<string, string> = { name, deviceType };
    if (ipAddress) payload.ipAddress = ipAddress;
    if (macAddress) payload.macAddress = macAddress;

    if (editDevice) {
      await api.put(`/devices/${editDevice._id}`, payload);
    } else {
      await api.post('/devices', payload);
    }
    setFormOpen(false);
    resetForm();
    refetch();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/devices/${deleteTarget._id}`);
    setDeleteTarget(null);
    refetch();
  };

  const handleCommand = async (d: Device, command: string) => {
    try {
      await api.post(`/devices/${d._id}/command`, { command });
      refetch();
    } catch (err) {
      console.error(`Command ${command} failed:`, err);
    }
  };

  return (
    <DashboardLayout title="Devices">
      {isAdmin && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate}>
            Register Device
          </Button>
        </Box>
      )}

      {isStale && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
          <StalenessIndicator lastUpdated={lastUpdated} loading={loading} />
        </Box>
      )}

      <DeviceTable
        devices={devices}
        onEdit={handleOpenEdit}
        onDelete={setDeleteTarget}
        onCommand={handleCommand}
        isAdmin={isAdmin}
      />

      {/* Create/Edit Dialog */}
      <ResponsiveDialog open={formOpen} onClose={() => setFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editDevice ? 'Edit Device' : 'Register Device'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth required />
            <TextField label="IP Address" value={ipAddress} onChange={(e) => setIpAddress(e.target.value)} fullWidth inputMode="url" />
            <TextField label="MAC Address" value={macAddress} onChange={(e) => setMacAddress(e.target.value)} fullWidth placeholder="AA:BB:CC:DD:EE:FF" />
            <TextField label="Device Type" value={deviceType} onChange={(e) => setDeviceType(e.target.value)} fullWidth />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} variant="contained" disabled={!name}>
            {editDevice ? 'Save Changes' : 'Register'}
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Delete Confirmation */}
      <ResponsiveDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete device <strong>{deleteTarget?.name}</strong>?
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
