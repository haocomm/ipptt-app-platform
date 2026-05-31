'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Chip,
  Avatar,
  Box,
  Typography,
  Tooltip,
} from '@mui/material';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import { ManagerCard } from './ManagerCard';
import {
  Edit as EditIcon,
  Delete as DeleteIcon,
  CheckCircle as ApproveIcon,
  Cancel as RejectIcon,
} from '@mui/icons-material';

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

interface ManagerTableProps {
  managers: Manager[];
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

export function ManagerTable({ managers, currentUserId, onEdit, onDelete, onApprove, onReject }: ManagerTableProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
        {managers.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">No managers found</Typography>
          </Box>
        ) : (
          managers.map((m) => (
            <ManagerCard
              key={m._id}
              manager={m}
              currentUserId={currentUserId}
              onEdit={onEdit}
              onDelete={onDelete}
              onApprove={onApprove}
              onReject={onReject}
            />
          ))
        )}
      </Box>
    );
  }

  return (
    <TableContainer component={Paper} sx={{ bgcolor: 'background.paper' }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Manager</TableCell>
            <TableCell>Email</TableCell>
            <TableCell>Role</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Provider</TableCell>
            <TableCell>Created</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {managers.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} align="center">
                <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                  No managers found
                </Typography>
              </TableCell>
            </TableRow>
          ) : (
            managers.map((m) => (
              <TableRow key={m._id} hover>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar src={m.avatarUrl} sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                      {m.name.charAt(0).toUpperCase()}
                    </Avatar>
                    <Typography variant="body2">{m.name}</Typography>
                  </Box>
                </TableCell>
                <TableCell>{m.email}</TableCell>
                <TableCell>
                  <Chip
                    label={m.role}
                    size="small"
                    color={m.role === 'admin' ? 'primary' : 'default'}
                    sx={{ textTransform: 'capitalize' }}
                  />
                </TableCell>
                <TableCell>
                  <Chip
                    label={m.status || 'approved'}
                    size="small"
                    color={statusColor(m.status || 'approved') as any}
                    sx={{ textTransform: 'capitalize' }}
                  />
                </TableCell>
                <TableCell>
                  <Chip label={m.oauthProvider} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
                </TableCell>
                <TableCell>{new Date(m.createdAt).toLocaleDateString()}</TableCell>
                <TableCell align="right">
                  <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                    {m.status === 'pending' && onApprove && (
                      <Tooltip title="Approve">
                        <IconButton size="small" color="success" onClick={() => onApprove(m)}>
                          <ApproveIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    {(m.status === 'pending' || m.status === 'approved') && m._id !== currentUserId && onReject && (
                      <Tooltip title="Reject">
                        <IconButton size="small" color="error" onClick={() => onReject(m)}>
                          <RejectIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    {m.status === 'rejected' && onApprove && (
                      <Tooltip title="Approve">
                        <IconButton size="small" color="success" onClick={() => onApprove(m)}>
                          <ApproveIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => onEdit(m)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title={m._id === currentUserId ? 'Cannot delete yourself' : 'Delete'}>
                      <span>
                        <IconButton
                          size="small"
                          onClick={() => onDelete(m)}
                          disabled={m._id === currentUserId}
                          color="error"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Box>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
