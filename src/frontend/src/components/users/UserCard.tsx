'use client';

import { Chip, IconButton, Tooltip } from '@mui/material';
import { Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { MobileCard } from '@/components/shared/MobileCard';

interface MumbleUser {
  id: number;
  name: string;
  email: string;
}

interface UserCardProps {
  user: MumbleUser;
  onEdit: (user: MumbleUser) => void;
  onDelete: (user: MumbleUser) => void;
}

export function UserCard({ user, onEdit, onDelete }: UserCardProps) {
  return (
    <MobileCard
      title={user.name}
      subtitle={user.email || '--'}
      statusChip={
        <Chip label="Registered" size="small" color="success" />
      }
      actions={
        <>
          <Tooltip title="Edit">
            <IconButton size="small" onClick={() => onEdit(user)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton size="small" onClick={() => onDelete(user)} color="error">
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      }
    >
      <Chip label={`#${user.id}`} size="small" variant="outlined" />
    </MobileCard>
  );
}
