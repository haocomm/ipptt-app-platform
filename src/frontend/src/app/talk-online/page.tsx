'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  Paper,
  Chip,
  Alert,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Mic as MicIcon,
  FiberManualRecord as DotIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

export default function TalkOnlinePage() {
  const [username, setUsername] = useState<string>('Guest');
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [iframeError, setIframeError] = useState(false);

  useEffect(() => {
    // Get username from stored user data
    try {
      const token = localStorage.getItem('accessToken');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (payload.email) {
          setUsername(payload.email.split('@')[0]);
        }
      }
    } catch {
      // Fallback to Guest
    }
  }, []);

  // mumble-web supports ?username= parameter for pre-filling the username field
  // In production Nginx proxies /mumble-web/, in dev we hit the container port directly.
  const mumbleWebUrl = useMemo(() => {
    const params = new URLSearchParams({ username });
    const baseUrl = process.env.NEXT_PUBLIC_MUMBLE_WEB_URL || '/mumble-web/';
    const separator = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${separator}${params.toString()}`;
  }, [username]);

  return (
    <DashboardLayout title="Talk Online">
      <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100dvh - 140px)' }}>
        {/* Header Bar */}
        <Paper
          variant="outlined"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            py: 1,
            mb: 1,
            flexShrink: 0,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <MicIcon color="primary" />
            <Typography variant="subtitle1" fontWeight={600}>
              Mumble Web Client
            </Typography>
            <Chip
              icon={<DotIcon sx={{ fontSize: 12 }} />}
              label={iframeLoaded ? 'Connected' : 'Loading...'}
              size="small"
              color={iframeLoaded ? 'success' : 'default'}
              sx={{ height: 24 }}
            />
          </Box>
          <Typography variant="caption" color="text.secondary">
            Joined as: <strong>{username}</strong>
          </Typography>
        </Paper>

        {/* Instructions */}
        <Accordion
          sx={{
            mb: 1,
            flexShrink: 0,
            '&:before': { display: 'none' },
            bgcolor: 'background.paper',
          }}
          disableGutters
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography variant="body2" color="text.secondary">
              Usage Instructions
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Box component="ul" sx={{ m: 0, pl: 2, '& li': { mb: 0.5 } }}>
              <li>
                <Typography variant="body2">
                  <strong>Push-to-Talk:</strong> Hold the configured key (default: left Ctrl) to transmit audio.
                </Typography>
              </li>
              <li>
                <Typography variant="body2">
                  <strong>Voice Activity:</strong> Switch to voice activity mode in settings for hands-free operation.
                </Typography>
              </li>
              <li>
                <Typography variant="body2">
                  <strong>Browser:</strong> Chrome and Firefox are recommended. Safari has limited WebRTC support.
                </Typography>
              </li>
              <li>
                <Typography variant="body2">
                  <strong>Microphone:</strong> Allow microphone access when prompted by the browser.
                </Typography>
              </li>
              <li>
                <Typography variant="body2">
                  <strong>Note:</strong> The username is pre-filled from your dashboard account. You may need to click
                  &quot;Connect&quot; inside the client to join the server.
                </Typography>
              </li>
            </Box>
          </AccordionDetails>
        </Accordion>

        {iframeError && (
          <Alert severity="warning" sx={{ mb: 1, flexShrink: 0 }}>
            Failed to load Mumble Web Client. Ensure the mumble-web service is running and accessible via Nginx at{' '}
            <code>/mumble-web/</code>.
          </Alert>
        )}

        {/* Iframe */}
        <Paper
          variant="outlined"
          sx={{
            flex: 1,
            overflow: 'hidden',
            borderRadius: 1,
            position: 'relative',
          }}
        >
          <Box
            component="iframe"
            src={mumbleWebUrl}
            onLoad={() => setIframeLoaded(true)}
            onError={() => setIframeError(true)}
            sx={{
              width: '100%',
              height: '100%',
              border: 'none',
              display: 'block',
            }}
            allow="microphone; autoplay"
            title="Mumble Web Client"
          />
        </Paper>
      </Box>
    </DashboardLayout>
  );
}
