'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Box, Button, DialogTitle, DialogContent, DialogActions, Typography,
  FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import { Add as AddIcon } from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { UserTable } from '@/components/users/UserTable';
import { UserForm } from '@/components/users/UserForm';
import api from '@/lib/api';

interface MumbleUser {
  id: number;
  name: string;
  email: string;
}

interface VServer { id: number; name: string; running: boolean; }

export default function UsersPage() {
  const [servers, setServers] = useState<VServer[]>([]);
  const [selectedServer, setSelectedServer] = useState<number>(1);
  const [users, setUsers] = useState<MumbleUser[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editUser, setEditUser] = useState<MumbleUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MumbleUser | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    api.get('/mumble/servers').then(({ data }) => {
      if (data.success && data.data.length > 0) setServers(data.data);
    }).catch(() => {});
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const { data } = await api.get(`/mumble/users?serverId=${selectedServer}`);
      if (data.success) setUsers(data.data);
    } catch {}
  }, [selectedServer]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreate = async (formData: { name: string; email?: string; password?: string }) => {
    await api.post(`/mumble/users?serverId=${selectedServer}`, formData);
    setRefreshKey(k => k + 1);
    fetchUsers();
  };

  const handleEdit = (u: MumbleUser) => {
    setEditUser(u);
    setFormOpen(true);
  };

  const handleUpdate = async (formData: { name: string; email?: string }) => {
    if (!editUser) return;
    await api.put(`/mumble/users/${editUser.id}?serverId=${selectedServer}`, formData);
    setEditUser(null);
    fetchUsers();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/mumble/users/${deleteTarget.id}?serverId=${selectedServer}`);
    } catch (err) {
      console.error('Delete user failed:', err);
    }
    setDeleteTarget(null);
    fetchUsers();
  };

  return (
    <DashboardLayout title="Users">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        {servers.length > 1 ? (
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel>Server</InputLabel>
            <Select
              value={selectedServer}
              label="Server"
              onChange={(e) => {
                setSelectedServer(Number(e.target.value));
                setUsers([]);
              }}
            >
              {servers.filter(s => s.running).map((s) => (
                <MenuItem key={s.id} value={s.id}>{s.name} (ID: {s.id})</MenuItem>
              ))}
            </Select>
          </FormControl>
        ) : (
          <Box />
        )}
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setEditUser(null);
            setFormOpen(true);
          }}
        >
          Add User
        </Button>
      </Box>

      <UserTable key={refreshKey} users={users} onEdit={handleEdit} onDelete={setDeleteTarget} />

      <UserForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditUser(null);
        }}
        onSubmit={editUser ? handleUpdate : handleCreate}
        user={editUser}
      />

      <ResponsiveDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to unregister <strong>{deleteTarget?.name}</strong> from the Mumble server?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button onClick={handleDelete} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </ResponsiveDialog>
    </DashboardLayout>
  );
}
