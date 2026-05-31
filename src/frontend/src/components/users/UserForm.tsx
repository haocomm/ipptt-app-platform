'use client';

import { useState, useEffect } from 'react';
import {
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Stack,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';

interface MumbleUser {
  id: number;
  name: string;
  email: string;
}

interface UserFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; email?: string; password?: string }) => Promise<void>;
  user?: MumbleUser | null;
}

export function UserForm({ open, onClose, onSubmit, user }: UserFormProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const isEditing = !!user;

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmail(user.email);
      setPassword('');
    } else {
      setName('');
      setEmail('');
      setPassword('');
    }
  }, [user, open]);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      const data: { name: string; email?: string; password?: string } = { name };
      if (email) data.email = email;
      if (password && !isEditing) data.password = password;
      await onSubmit(data);
      onClose();
    } catch (err) {
      console.error('Failed to submit user:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEditing ? 'Edit User' : 'Add User'}</DialogTitle>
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
          />
          {!isEditing && (
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              fullWidth
              helperText="Optional — for Mumble server authentication"
            />
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={handleSubmit} variant="contained" disabled={loading || !name}>
          {isEditing ? 'Save Changes' : 'Create'}
        </Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}
