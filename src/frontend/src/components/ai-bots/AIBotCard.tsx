'use client';

import { Box, Typography, Chip, IconButton, Tooltip } from '@mui/material';
import {
  Description as LogIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  SmartToy as BotIcon,
  PlayArrow as StartIcon,
  Stop as StopIcon,
  Refresh as RestartIcon,
} from '@mui/icons-material';
import { MobileCard } from '@/components/shared/MobileCard';

interface AiBot {
  _id: string;
  name: string;
  enabled: boolean;
  containerName: string;
  mumbleHost: string;
  mumblePort: number;
  mumbleUser: string;
  mumblePassword: string;
  mumbleChannel: string;
  geminiApiKey: string;
  botPrompt: string;
  sttLanguage: string;
  ttsLanguage: string;
  containerStatus?: {
    status: 'running' | 'stopped' | 'not_found' | 'error';
    state?: string;
    startedAt?: string;
  };
}

interface AIBotCardProps {
  bot: AiBot;
  onStart: (bot: AiBot) => void;
  onStop: (bot: AiBot) => void;
  onRestart: (bot: AiBot) => void;
  onLogs: (bot: AiBot) => void;
  onEdit: (bot: AiBot) => void;
  onDelete: (bot: AiBot) => void;
  isAdmin: boolean;
  actionLoading?: string | null;
}

const statusColor = (status?: string) => {
  if (status === 'running') return 'success';
  if (status === 'stopped') return 'warning';
  return 'default';
};

export function AIBotCard({ bot, onStart, onStop, onRestart, onLogs, onEdit, onDelete, isAdmin, actionLoading }: AIBotCardProps) {
  return (
    <MobileCard
      title={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <BotIcon fontSize="small" color="primary" />
          <Typography variant="body2" fontWeight={500}>{bot.name}</Typography>
        </Box>
      }
      statusChip={
        <Chip
          label={bot.containerStatus?.status || 'unknown'}
          size="small"
          color={statusColor(bot.containerStatus?.status) as any}
          sx={{ textTransform: 'capitalize' }}
        />
      }
      actions={
        isAdmin ? (
          <>
            <Tooltip title="Start">
              <IconButton
                size="small"
                color="success"
                onClick={() => onStart(bot)}
                disabled={actionLoading === `${bot._id}-start`}
              >
                <StartIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Stop">
              <IconButton
                size="small"
                color="warning"
                onClick={() => onStop(bot)}
                disabled={actionLoading === `${bot._id}-stop`}
              >
                <StopIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Restart">
              <IconButton
                size="small"
                onClick={() => onRestart(bot)}
                disabled={actionLoading === `${bot._id}-restart`}
              >
                <RestartIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Logs">
              <IconButton size="small" onClick={() => onLogs(bot)}>
                <LogIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Edit">
              <IconButton size="small" onClick={() => onEdit(bot)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete">
              <IconButton size="small" onClick={() => onDelete(bot)} color="error">
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </>
        ) : undefined
      }
    >
      {/* Detail field rows */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
        <Typography variant="caption" color="text.secondary">Mumble Server</Typography>
        <Chip
          label={`${bot.mumbleHost}:${bot.mumblePort}`}
          size="small"
          variant="outlined"
          sx={{ fontFamily: 'monospace', height: 22 }}
        />
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
        <Typography variant="caption" color="text.secondary">Channel</Typography>
        <Typography variant="body2">{bot.mumbleChannel || '(default)'}</Typography>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.25 }}>
        <Typography variant="caption" color="text.secondary">Bot User</Typography>
        <Typography variant="body2">{bot.mumbleUser}</Typography>
      </Box>
    </MobileCard>
  );
}
