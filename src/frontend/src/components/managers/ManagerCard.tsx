'use client';

import { Box, Typography, Chip, IconButton, Tooltip, Avatar } from '@mui/material';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
} from '@mui/icons-material';
import { MobileCard } from '@/components/shared/MobileCard';

interface Manager {
  _id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  role: 'admin' | 'user';
  status: 'pending' | 'approved' | 'rejected';
  oauthProvider: string;
  createdAt: string;
}

interface ManagerCardProps {
  manager: Manager;
  currentUserId?: string;
  onEdit: (manager: Manager) => void;
  onDelete: (manager: Manager) => void;
  onApprove?: (manager: Manager) => void;
  onReject?: (manager: Manager) => void;
}

const statusColor = (status: string) => {
  if (status === 'approved') return 'success';
  if (status === 'pending') return 'warning';
  if (status === 'rejected') return 'error';
  return 'default';
};

export function ManagerCard({ manager, currentUserId, onEdit, onDelete, onApprove, onReject }: ManagerCardProps) {
  const isSelf = manager._id === currentUserId;

  return (
    <MobileCard
      title={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar src={manager.avatarUrl} sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
            {manager.name.charAt(0).toUpperCase()}
          </Avatar>
          <Typography variant="body2">{manager.name}</Typography>
        </Box>
      }
      subtitle={manager.email}
      statusChip={
        <Chip
          label={manager.status || 'approved'}
          size="small"
          color={statusColor(manager.status || 'approved') as any}
          sx={{ textTransform: 'capitalize' }}
        />
      }
      actions={
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {manager.status === 'pending' && onApprove && (
            <Tooltip title="Approve">
              <IconButton size="small" color="success" onClick={() => onApprove(manager)}>
                <ApproveIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {(manager.status === 'pending' || manager.status === 'approved') && !isSelf && onReject && (
            <Tooltip title="Reject">
              <IconButton size="small" color="error" onClick={() => onReject(manager)}>
                <RejectIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {manager.status === 'rejected' && onApprove && (
            <Tooltip title="Approve">
              <IconButton size="small" color="success" onClick={() => onApprove(manager)}>
                <ApproveIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title="Edit">
            <IconButton size="small" onClick={() => onEdit(manager)}>
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title={isSelf ? 'Cannot delete yourself' : 'Delete'}>
            <span>
              <IconButton
                size="small"
                onClick={() => onDelete(manager)}
                disabled={isSelf}
                color="error"
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
      }
    >
      {/* Detail field rows */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
        <Typography variant="caption" color="text.secondary">Role</Typography>
        <Chip
          label={manager.role}
          size="small"
          color={manager.role === 'admin' ? 'primary' : 'default'}
          sx={{ textTransform: 'capitalize' }}
        />
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
        <Typography variant="caption" color="text.secondary">Provider</Typography>
        <Chip
          label={manager.oauthProvider}
          size="small"
          variant="outlined"
          sx={{ textTransform: 'capitalize' }}
        />
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
        <Typography variant="caption" color="text.secondary">Created</Typography>
        <Typography variant="caption">
          {new Date(manager.createdAt).toLocaleDateString()}
        </Typography>
      </Box>
    </MobileCard>
  );
}
