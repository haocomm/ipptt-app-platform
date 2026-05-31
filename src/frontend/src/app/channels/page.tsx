'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Box, Button, DialogTitle, DialogContent, DialogActions,
  Typography, Card, CardContent, Chip, Avatar, Stack, Divider, Tooltip,
  IconButton, FormControl, InputLabel, Select, MenuItem,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  VolumeUp as SpeakingIcon,
  VolumeOff as MutedIcon,
  HeadsetOff as DeafIcon,
  Refresh as RefreshIcon,
  Folder as ChannelIcon,
  Person as PersonIcon,
  FiberManualRecord as OnlineIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ChannelForm } from '@/components/channels/ChannelForm';
import api from '@/lib/api';

interface OnlineUser {
  session: number;
  userid: number;
  name: string;
  channel: number;
  mute: boolean;
  deaf: boolean;
  onlineSecs: number;
  idleSecs: number;
  os: string;
  version: string;
}

interface ChannelNode {
  id: number;
  name: string;
  description: string;
  parent: number;
  users: OnlineUser[];
  children: ChannelNode[];
}

interface ServerInfo {
  name: string;
  uptime: number;
  userCount: number;
  maxUsers: number;
}

interface MumbleChannel {
  id: number;
  name: string;
  description: string;
  parentId: number;
  position: number;
  userCount: number;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

function UserChip({ user }: { user: OnlineUser }) {
  const tooltip = [
    user.os && `OS: ${user.os}`,
    user.version && `Client: ${user.version}`,
    `Online: ${formatDuration(user.onlineSecs)}`,
    user.idleSecs > 30 && `Idle: ${formatDuration(user.idleSecs)}`,
  ].filter(Boolean).join(' | ');

  return (
    <Tooltip title={tooltip} arrow>
      <Chip
        avatar={
          <Avatar sx={{ bgcolor: user.idleSecs > 300 ? 'warning.main' : 'success.main', width: 24, height: 24 }}>
            <PersonIcon sx={{ fontSize: 14 }} />
          </Avatar>
        }
        label={
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            {user.name}
            {user.mute && <MutedIcon sx={{ fontSize: 14, color: 'error.main' }} />}
            {user.deaf && <DeafIcon sx={{ fontSize: 14, color: 'error.main' }} />}
          </Box>
        }
        variant="outlined"
        size="small"
        sx={{ borderColor: user.idleSecs > 300 ? 'warning.main' : 'success.main' }}
      />
    </Tooltip>
  );
}

function ChannelTreeNode({
  node,
  depth = 0,
  onEdit,
  onDelete,
}: {
  node: ChannelNode;
  depth?: number;
  onEdit: (ch: MumbleChannel) => void;
  onDelete: (ch: MumbleChannel) => void;
}) {
  const channelAsEditable: MumbleChannel = {
    id: node.id,
    name: node.name,
    description: node.description,
    parentId: node.parent,
    position: 0,
    userCount: node.users.length,
  };

  return (
    <Box sx={{ ml: depth * 3 }}>
      <Card
        variant="outlined"
        sx={{
          mb: 1,
          bgcolor: node.users.length > 0 ? 'rgba(46, 125, 50, 0.08)' : 'background.paper',
          borderColor: node.users.length > 0 ? 'success.main' : 'divider',
          borderLeftWidth: 3,
        }}
      >
        <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <ChannelIcon sx={{ color: 'primary.main', fontSize: 20 }} />
              <Typography variant="subtitle2">{node.name}</Typography>
              {node.users.length > 0 && (
                <Chip
                  icon={<OnlineIcon sx={{ fontSize: '10px !important' }} />}
                  label={`${node.users.length} online`}
                  size="small"
                  color="success"
                  variant="outlined"
                  sx={{ height: 22, '& .MuiChip-label': { px: 0.5, fontSize: '0.75rem' } }}
                />
              )}
              {node.description && (
                <Typography variant="caption" color="text.secondary">
                  — {node.description}
                </Typography>
              )}
            </Box>
            {node.id !== 0 && (
              <Box>
                <Tooltip title="Edit">
                  <IconButton size="small" onClick={() => onEdit(channelAsEditable)}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Delete">
                  <IconButton size="small" color="error" onClick={() => onDelete(channelAsEditable)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Box>
            )}
          </Box>

          {node.users.length > 0 && (
            <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap', gap: 0.5 }}>
              {node.users.map((u) => (
                <UserChip key={u.session} user={u} />
              ))}
            </Stack>
          )}
        </CardContent>
      </Card>

      {node.children.map((child) => (
        <ChannelTreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </Box>
  );
}

interface VServer { id: number; name: string; running: boolean; }

export default function ChannelsPage() {
  const [servers, setServers] = useState<VServer[]>([]);
  const [selectedServer, setSelectedServer] = useState<number>(1);
  const [tree, setTree] = useState<ChannelNode | null>(null);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editChannel, setEditChannel] = useState<MumbleChannel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MumbleChannel | null>(null);

  // Fetch server list
  useEffect(() => {
    api.get('/mumble/servers').then(({ data }) => {
      if (data.success && data.data.length > 0) {
        setServers(data.data);
      }
    }).catch((err) => {
      console.error('Failed to fetch servers:', err);
    });
  }, []);

  const fetchTree = useCallback(async () => {
    try {
      const { data } = await api.get(`/mumble/channels/tree?serverId=${selectedServer}`);
      if (data.success) {
        setTree(data.data.tree);
        setServerInfo(data.data.server);
      }
    } catch (err) {
      console.error('Failed to fetch channel tree:', err);
    }
  }, [selectedServer]);

  useEffect(() => {
    fetchTree();
    const interval = setInterval(fetchTree, 10000);
    return () => clearInterval(interval);
  }, [fetchTree]);

  const handleCreate = async (formData: { name: string; description?: string }) => {
    await api.post(`/mumble/channels?serverId=${selectedServer}`, formData);
    fetchTree();
  };

  const handleEdit = (ch: MumbleChannel) => {
    setEditChannel(ch);
    setFormOpen(true);
  };

  const handleUpdate = async (formData: { name: string; description?: string }) => {
    if (!editChannel) return;
    await api.put(`/mumble/channels/${editChannel.id}?serverId=${selectedServer}`, formData);
    setEditChannel(null);
    fetchTree();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/mumble/channels/${deleteTarget.id}?serverId=${selectedServer}`);
    setDeleteTarget(null);
    fetchTree();
  };

  // Count total online users recursively
  const countUsers = (node: ChannelNode): number =>
    node.users.length + node.children.reduce((sum, ch) => sum + countUsers(ch), 0);

  return (
    <DashboardLayout title="Channels">
      {/* Server selector + status bar */}
      {servers.length > 1 && (
        <FormControl size="small" sx={{ mb: 2, minWidth: 220 }}>
          <InputLabel>Server</InputLabel>
          <Select
            value={selectedServer}
            label="Server"
            onChange={(e) => {
              setSelectedServer(Number(e.target.value));
              setTree(null);
            }}
          >
            {servers.filter(s => s.running).map((s) => (
              <MenuItem key={s.id} value={s.id}>{s.name} (ID: {s.id})</MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      {serverInfo && (
        <Card variant="outlined" sx={{ mb: 2, bgcolor: 'background.paper' }}>
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Typography variant="subtitle1" fontWeight="bold">
                  {serverInfo.name}
                </Typography>
                <Divider orientation="vertical" flexItem />
                <Chip
                  icon={<OnlineIcon sx={{ fontSize: '10px !important', color: 'success.main' }} />}
                  label={`${tree ? countUsers(tree) : 0} / ${serverInfo.maxUsers} users`}
                  size="small"
                  variant="outlined"
                />
                <Chip
                  label={`Uptime: ${formatDuration(serverInfo.uptime)}`}
                  size="small"
                  variant="outlined"
                />
              </Stack>
              <Stack direction="row" spacing={1}>
                <Tooltip title="Refresh">
                  <IconButton size="small" onClick={fetchTree}>
                    <RefreshIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={() => {
                    setEditChannel(null);
                    setFormOpen(true);
                  }}
                >
                  Add Channel
                </Button>
              </Stack>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Channel tree */}
      {tree ? (
        <ChannelTreeNode node={tree} onEdit={handleEdit} onDelete={setDeleteTarget} />
      ) : (
        <Typography color="text.secondary">Loading channel tree...</Typography>
      )}

      <ChannelForm
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditChannel(null);
        }}
        onSubmit={editChannel ? handleUpdate : handleCreate}
        channel={editChannel}
      />

      <ResponsiveDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete channel <strong>{deleteTarget?.name}</strong>?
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
