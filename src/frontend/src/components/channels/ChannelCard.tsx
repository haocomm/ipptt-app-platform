'use client';

import { Chip, IconButton, Tooltip } from '@mui/material';
import { Edit as EditIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { MobileCard } from '@/components/shared/MobileCard';

interface MumbleChannel {
  id: number;
  name: string;
  description: string;
  parentId: number;
  position: number;
  userCount: number;
}

interface ChannelCardProps {
  channel: MumbleChannel;
  onEdit: (channel: MumbleChannel) => void;
  onDelete: (channel: MumbleChannel) => void;
}

export function ChannelCard({ channel, onEdit, onDelete }: ChannelCardProps) {
  return (
    <MobileCard
      title={channel.name}
      subtitle={channel.description || '--'}
      statusChip={
        <Chip
          label={channel.userCount}
          size="small"
          color={channel.userCount > 0 ? 'success' : 'default'}
        />
      }
      actions={
        <>
          <Tooltip title="Edit">
            <IconButton size="small" onClick={() => onEdit(channel)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton size="small" onClick={() => onDelete(channel)} color="error">
              <DeleteIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      }
    >
      <Chip label={`#${channel.id}`} size="small" variant="outlined" />
    </MobileCard>
  );
}
