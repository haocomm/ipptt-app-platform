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

interface MumbleChannel {
  id: number;
  name: string;
  description: string;
  parentId: number;
  position: number;
  userCount: number;
}

interface ChannelFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; description?: string }) => Promise<void>;
  channel?: MumbleChannel | null;
}

export function ChannelForm({ open, onClose, onSubmit, channel }: ChannelFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const isEditing = !!channel;

  useEffect(() => {
    if (channel) {
      setName(channel.name);
      setDescription(channel.description);
    } else {
      setName('');
      setDescription('');
    }
  }, [channel, open]);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await onSubmit({ name, description: description || undefined });
      onClose();
    } catch (err) {
      console.error('Failed to submit channel:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveDialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEditing ? 'Edit Channel' : 'Add Channel'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Channel Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            fullWidth
            required
          />
          <TextField
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
            multiline
            rows={3}
          />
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
