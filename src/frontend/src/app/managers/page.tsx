'use client';

import { useEffect, useState, useCallback } from 'react';
import { Box, Button, DialogTitle, DialogContent, DialogActions, Typography } from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import { Add as AddIcon } from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ManagerTable } from '@/components/managers/ManagerTable';
import { ManagerForm } from '@/components/managers/ManagerForm';
import { useAuth } from '@/lib/auth';
import api from '@/lib/api';

interface Manager {
  _id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  role: 'admin' | 'user';
  status: 'pending' | 'approved' | 'rejected';
  oauthProvider: string;
  oauthId?: string;
  createdAt: string;
}

export default function ManagersPage() {
  const { user } = useAuth();
  const [managers, setManagers] = useState<Manager[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editManager, setEditManager] = useState<Manager | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Manager | null>(null);

  const fetchManagers = useCallback(async () => {
    try {
      const { data } = await api.get('/managers');
      if (data.success) setManagers(data.data);
    } catch (err) {
      console.error('Failed to fetch managers:', err);
    }
  }, []);

  useEffect(() => {
    fetchManagers();
  }, [fetchManagers]);

  const handleCreate = async (formData: Record<string, string>) => {
    await api.post('/managers', formData);
    fetchManagers();
  };

  const handleEdit = (m: Manager) => {
    setEditManager(m);
    setFormOpen(true);
  };

  const handleUpdate = async (formData: Record<string, string>) => {
    if (!editManager) return;
    await api.put(`/managers/${editManager._id}`, { name: formData.name, role: formData.role });
    setEditManager(null);
    fetchManagers();
  };

  const handleApprove = async (m: Manager) => {
    await api.post(`/managers/${m._id}/approve`);
    fetchManagers();
  };

  const handleReject = async (m: Manager) => {
    await api.post(`/managers/${m._id}/reject`);
    fetchManagers();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/managers/${deleteTarget._id}`);
    setDeleteTarget(null);
    fetchManagers();
  };

  return (
    <DashboardLayout title="Managers">
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setEditManager(null);
            setFormOpen(true);
          }}
        >
          Add Manager
        </Button>
      </Box>

      <ManagerTable
        managers={managers}
        currentUserId={user?._id}
        onEdit={handleEdit}
        onDelete={setDeleteTarget}
        onApprove={handleApprove}
        onReject={handleReject}
      />

      <ManagerForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditManager(null);
        }}
        onSubmit={editManager ? handleUpdate : handleCreate}
        manager={editManager}
      />

      <ResponsiveDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>? This action cannot be undone.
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
