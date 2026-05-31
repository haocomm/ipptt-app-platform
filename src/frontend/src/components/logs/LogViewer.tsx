'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Typography,
  Chip,
  FormControlLabel,
  Switch,
  Paper,
} from '@mui/material';
import { useSocket } from '@/lib/hooks/useSocket';
import { useIsMobile } from '@/lib/hooks/useIsMobile';

interface LogEntry {
  _id: string;
  eventType: string;
  actorId?: string;
  actorType?: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

interface LogViewerProps {
  logs: LogEntry[];
  onNewLog?: (log: LogEntry) => void;
}

const EVENT_TYPE_COLORS: Record<string, 'success' | 'error' | 'warning' | 'info' | 'default'> = {
  'auth.login': 'success',
  'auth.logout': 'default',
  'device.registered': 'info',
  'device.deleted': 'error',
  'device.muted': 'warning',
  'device.unmuted': 'info',
  'manager.created': 'info',
  'manager.updated': 'warning',
  'manager.deleted': 'error',
  'provision.config_assigned': 'info',
  'provision.config_rollback': 'warning',
  'provision.template_created': 'info',
  'provision.template_deleted': 'error',
};

function getEventColor(eventType: string): 'success' | 'error' | 'warning' | 'info' | 'default' {
  if (EVENT_TYPE_COLORS[eventType]) return EVENT_TYPE_COLORS[eventType];
  if (eventType.includes('delete') || eventType.includes('kick')) return 'error';
  if (eventType.includes('create') || eventType.includes('register')) return 'info';
  if (eventType.includes('update') || eventType.includes('mute')) return 'warning';
  return 'default';
}

export function LogViewer({ logs, onNewLog }: LogViewerProps) {
  const isMobile = useIsMobile();
  const [autoScroll, setAutoScroll] = useState(true);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const listRef = useRef<HTMLDivElement>(null);

  const { data: newLog } = useSocket<LogEntry>({
    room: 'logs',
    event: 'log:new',
  });

  useEffect(() => {
    if (newLog && onNewLog) {
      onNewLog(newLog);
      setNewIds((prev) => new Set(prev).add(newLog._id));
      // Remove highlight after 3s
      setTimeout(() => {
        setNewIds((prev) => {
          const next = new Set(prev);
          next.delete(newLog._id);
          return next;
        });
      }, 3000);
    }
  }, [newLog, onNewLog]);

  useEffect(() => {
    if (autoScroll && listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [logs, autoScroll]);

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
        <FormControlLabel
          control={<Switch size="small" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />}
          label={<Typography variant="caption">Auto-scroll</Typography>}
        />
      </Box>

      <Paper
        ref={listRef}
        variant="outlined"
        sx={{
          maxHeight: 500,
          overflow: 'auto',
          p: 0,
        }}
      >
        {logs.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              No log entries found
            </Typography>
          </Box>
        ) : (
          logs.map((log) => (
            <Box
              key={log._id}
              sx={{
                ...(isMobile
                  ? { display: 'flex', flexDirection: 'column', gap: 0.5 }
                  : { display: 'flex', alignItems: 'center', gap: 1.5 }),
                px: 2,
                py: isMobile ? 1.5 : 1,
                borderBottom: '1px solid',
                borderColor: 'divider',
                bgcolor: newIds.has(log._id) ? 'action.selected' : 'transparent',
                transition: 'background-color 0.5s ease',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                <Chip
                  label={log.eventType}
                  size="small"
                  color={getEventColor(log.eventType)}
                  sx={{
                    minWidth: isMobile ? undefined : 140,
                    fontSize: '0.65rem',
                    height: 22,
                  }}
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ minWidth: isMobile ? undefined : 150, flexShrink: 0 }}
                >
                  {new Date(log.timestamp).toLocaleString()}
                </Typography>
              </Box>
              <Typography variant="body2" sx={{ flex: 1, fontSize: '0.8rem' }}>
                {log.targetType && (
                  <Typography component="span" variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
                    {log.targetType}
                    {log.targetId && ` #${log.targetId.slice(-6)}`}
                  </Typography>
                )}
                {log.details && Object.keys(log.details).length > 0 && (
                  <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                    {Object.entries(log.details)
                      .slice(0, 3)
                      .map(([k, v]) => `${k}: ${v}`)
                      .join(', ')}
                  </Typography>
                )}
              </Typography>
              {!isMobile && (
                <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
                  {log.actorType || ''}
                </Typography>
              )}
            </Box>
          ))
        )}
      </Paper>
    </Box>
  );
}
