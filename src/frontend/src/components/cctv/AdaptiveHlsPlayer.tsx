'use client';

import { useEffect, useRef, useState } from 'react';
import { Box, Typography, CircularProgress, Chip } from '@mui/material';
import Hls from 'hls.js';
import { useNetworkQuality } from '@/lib/hooks/useNetworkQuality';

interface AdaptiveHlsPlayerProps {
  url: string;
  networkQuality?: 'slow-2g' | '2g' | '3g' | '4g' | 'unknown';
}

export function AdaptiveHlsPlayer({ url, networkQuality }: AdaptiveHlsPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const detectedQuality = useNetworkQuality();
  const effectiveQuality = networkQuality ?? detectedQuality;

  const badgeColor = (() => {
    switch (effectiveQuality) {
      case '4g': return 'success' as const;
      case '3g': return 'warning' as const;
      case '2g':
      case 'slow-2g': return 'error' as const;
      default: return 'default' as const;
    }
  })();

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    let hls: Hls | null = null;
    let destroyed = false;

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      setLoading(false);
      video.play().catch(() => {});
      return () => { destroyed = true; };
    }

    if (!Hls.isSupported()) {
      setError('HLS playback is not supported in this browser.');
      setLoading(false);
      return;
    }

    hls = new Hls({
      enableWorker: true,
      lowLatencyMode: true,
      capLevelToPlayerSize: true,
      maxBufferLength: 30,
      maxMaxBufferLength: 60,
      startLevel: -1,
      abrEwmaFastLive: 3,
      abrEwmaSlowLive: 9,
      abrEwmaDefaultEstimate: 500000,
      abrBandWidthFactor: 0.95,
      abrBandWidthUpFactor: 0.7,
      minAutoBitrate: 200000,
      xhrSetup: (xhr: XMLHttpRequest) => {
        xhr.withCredentials = false;
      },
    });

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      if (destroyed) return;
      setLoading(false);

      if (effectiveQuality === '4g' || effectiveQuality === 'unknown') {
        hls!.autoLevelCapping = -1;
      } else if (effectiveQuality === '3g') {
        hls!.autoLevelCapping = 1;
      } else {
        hls!.autoLevelCapping = 0;
      }

      video.play().catch(() => {});
    });

    hls.on(Hls.Events.ERROR, (_event: any, data: any) => {
      if (destroyed) return;
      if (data.fatal) {
        setLoading(false);
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          setError('Network error. The stream connection was lost. Trying to reconnect...');
          hls!.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          setError(null);
          hls!.recoverMediaError();
        } else {
          setError('Failed to load stream.');
        }
      }
    });

    hls.loadSource(url);
    hls.attachMedia(video);

    return () => {
      destroyed = true;
      if (hls) hls.destroy();
    };
  }, [url, effectiveQuality]);

  if (!url) {
    return (
      <Box sx={{ p: 3, textAlign: 'center', bgcolor: '#1e1e2e', borderRadius: 2 }}>
        <Typography color="text.secondary">Select a camera to view stream</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ position: 'relative' }}>
      <Box sx={{ bgcolor: '#000', borderRadius: 2, overflow: 'hidden', position: 'relative' }}>
        <video
          ref={videoRef}
          controls
          muted
          autoPlay
          playsInline
          style={{ width: '100%', maxHeight: '500px', display: 'block' }}
        />
        {loading && !error && (
          <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
            <CircularProgress sx={{ color: 'white' }} />
          </Box>
        )}

        <Chip
          label={effectiveQuality}
          size="small"
          color={badgeColor}
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            height: 20,
            fontSize: '0.65rem',
            fontWeight: 600,
            zIndex: 1,
          }}
        />
      </Box>

      {error ? (
        <Box sx={{ p: 3, textAlign: 'center', bgcolor: '#1e1e2e', borderRadius: 2, mt: 1 }}>
          <Typography color="error">{error}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block', wordBreak: 'break-all' }}>
            Stream URL: {url}
          </Typography>
        </Box>
      ) : (
        <Typography variant="caption" color="text.secondary" sx={{ p: 1, display: 'block', wordBreak: 'break-all' }}>
          {url}
        </Typography>
      )}
    </Box>
  );
}
