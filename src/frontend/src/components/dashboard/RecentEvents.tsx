'use client';

import { useEffect, useState } from 'react';
import {
  Card,
  CardContent,
  Typography,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Chip,
  Box,
} from '@mui/material';
import {
  Login as LoginIcon,
  PersonAdd as PersonAddIcon,
  Devices as DeviceIcon,
  Settings as ConfigIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import api from '@/lib/api';
import { useSocket } from '@/lib/hooks/useSocket';

interface EventLogEntry {
  _id: string;
  eventType: string;
  actorType?: string;
  actorId?: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  timestamp: string;
}

const eventIcons: Record<string, React.ReactNode> = {
  login: <LoginIcon fontSize="small" />,
  register: <PersonAddIcon fontSize="small" />,
  device: <DeviceIcon fontSize="small" />,
  config: <ConfigIcon fontSize="small" />,
};

function getEventIcon(eventType: string): React.ReactNode {
  const prefix = eventType.split('.')[0]?.split('_')[0];
  return eventIcons[prefix] || <InfoIcon fontSize="small" />;
}

function formatRelativeTime(timestamp: string): string {
  const diff = Date.now() - new Date(timestamp).getTime();
  const seconds = Math.floor(diff / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function RecentEvents() {
  const [events, setEvents] = useState<EventLogEntry[]>([]);

  const { data: newEvent } = useSocket<EventLogEntry>({
    room: 'logs',
    event: 'log:new',
  });

  useEffect(() => {
    api.get('/logs', { params: { limit: 10 } })
      .then(({ data }) => {
        if (data.success) {
          setEvents(data.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (newEvent) {
      setEvents((prev) => [newEvent, ...prev].slice(0, 10));
    }
  }, [newEvent]);

  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Recent Events
        </Typography>
        {events.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
            No events yet
          </Typography>
        ) : (
          <List dense disablePadding>
            {events.map((event) => (
              <ListItem
                key={event._id}
                sx={{
                  px: 0,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  '&:last-child': { borderBottom: 'none' },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  {getEventIcon(event.eventType)}
                </ListItemIcon>
                <ListItemText
                  primary={
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="body2" noWrap>
                        {event.eventType}
                      </Typography>
                      {event.actorType && (
                        <Chip label={event.actorType} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                      )}
                    </Box>
                  }
                  secondary={formatRelativeTime(event.timestamp)}
                />
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  );
}
