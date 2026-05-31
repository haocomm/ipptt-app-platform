'use client';

import { useState, useEffect } from 'react';
import {
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  MenuItem,
  Stack,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';

interface Manager {
  _id: string;
  email: string;
  name: string;
  role: 'admin' | 'user';
  oauthProvider?: string;
  oauthId?: string;
}

interface ManagerFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: Record<string, string>) => Promise<void>;
  manager?: Manager | null;
}

export function ManagerForm({ open, onClose, onSubmit, manager }: ManagerFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('user');
  const [loading, setLoading] = useState(false);

  const isEditing = !!manager;

  useEffect(() => {
    if (manager) {
      setName(manager.name);
      setEmail(manager.email);
      setRole(manager.role);
    } else {
      setName('');
      setEmail('');
      setRole('user');
    }
  }, [manager, open]);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await onSubmit({ name, email, role });
      onClose();
    } catch (err) {
      console.error('Failed to submit manager:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEditing ? 'Edit Manager' : 'Add Manager'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            fullWidth
            required
          />
          <TextField
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            required
            disabled={isEditing}
          />
          <TextField
            label="Role"
            select
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'user')}
            fullWidth
          >
            <MenuItem value="admin">Admin</MenuItem>
            <MenuItem value="user">User</MenuItem>
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={loading || !name || !email}
        >
          {isEditing ? 'Save Changes' : 'Create'}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}
