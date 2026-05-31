'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  CircularProgress,
  Paper,
  Button,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Chip,
  Alert,
  Snackbar,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import {
  Search as SearchIcon,
  Videocam as CctvIcon,
  Close as CloseIcon,
  FileUpload as ImportIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AdaptiveHlsPlayer } from '@/components/cctv/AdaptiveHlsPlayer';
import api from '@/lib/api';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import 'mapbox-gl/dist/mapbox-gl.css';

interface CctvCamera {
  _id: string;
  cctvId: string;
  name: string;
  lat: number;
  lng: number;
  streamUrl: string;
  status: string;
  source: string;
}

export default function CctvPage() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<Map<string, any>>(new Map());
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const isMobile = useIsMobile();

  const [cameras, setCameras] = useState<CctvCamera[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [selectedCamera, setSelectedCamera] = useState<CctvCamera | null>(null);
  const [streamOpen, setStreamOpen] = useState(false);

  // Import dialog
  const [importOpen, setImportOpen] = useState(false);
  const [importSource, setImportSource] = useState('');
  const [importUrl, setImportUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  const fetchCameras = useCallback(async () => {
    try {
      const params: any = { limit: 500 };
      if (sourceFilter) params.source = sourceFilter;
      if (search) params.search = search;
      const { data } = await api.get('/cctvs', { params });
      if (data.success) setCameras(data.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [sourceFilter, search]);

  const fetchSources = useCallback(async () => {
    try {
      const { data } = await api.get('/cctvs/sources');
      if (data.success) setSources(data.data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchSources();
  }, [fetchSources]);

  useEffect(() => {
    setLoading(true);
    const timeout = setTimeout(fetchCameras, 300);
    return () => clearTimeout(timeout);
  }, [fetchCameras]);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
    if (!token) {
      setMapError('Mapbox access token not configured.');
      return;
    }

    let cancelled = false;

    import('mapbox-gl').then((mapboxgl) => {
      if (cancelled || !mapContainer.current) return;

      mapboxgl.default.accessToken = token;

      const map = new mapboxgl.default.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/dark-v11',
        center: [100.88, 12.93],
        zoom: 12,
        dragRotate: true,
        touchZoomRotate: true,
        touchPitch: true,
        cooperativeGestures: isMobile,
      });

      map.addControl(new mapboxgl.default.NavigationControl(), 'top-right');

      map.on('load', () => {
        if (!cancelled) {
          mapRef.current = map;
          setMapLoaded(true);
        }
      });
    }).catch(() => {
      if (!cancelled) setMapError('Failed to load Mapbox GL.');
    });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update markers
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;

    import('mapbox-gl').then((mapboxgl) => {
      const currentIds = new Set(cameras.map((c) => c._id));

      // Remove stale markers
      markersRef.current.forEach((marker, id) => {
        if (!currentIds.has(id)) {
          marker.remove();
          markersRef.current.delete(id);
        }
      });

      // Add/update markers
      cameras.forEach((cam) => {
        const existing = markersRef.current.get(cam._id);

        if (existing) {
          existing.setLngLat([cam.lng, cam.lat]);
        } else {
          const isOnline = cam.status === 'online';
          const color = isOnline ? '#66BB6A' : (cam.status === 'offline' ? '#EF5350' : '#FFA726');

          const el = document.createElement('div');
          el.style.cssText = 'cursor: pointer;';

          const inner = document.createElement('div');
          inner.style.cssText = `
            width: 28px; height: 28px; border-radius: 50%;
            background: ${color}; border: 2px solid white;
            display: flex; align-items: center; justify-content: center;
            transition: transform 0.2s;
          `;
          inner.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg>`;
          el.appendChild(inner);

          el.onmouseenter = () => { inner.style.transform = 'scale(1.3)'; };
          el.onmouseleave = () => { inner.style.transform = 'scale(1)'; };

          el.addEventListener('click', (e) => {
            e.stopPropagation();
            setSelectedCamera(cam);
            setStreamOpen(true);
            mapRef.current?.flyTo({ center: [cam.lng, cam.lat], zoom: 15, duration: 1000 });
          });

          const marker = new mapboxgl.default.Marker({ element: el, anchor: 'center' })
            .setLngLat([cam.lng, cam.lat])
            .addTo(mapRef.current!);

          markersRef.current.set(cam._id, marker);
        }
      });

      // Fit bounds
      if (cameras.length > 0) {
        const bounds = new mapboxgl.default.LngLatBounds();
        cameras.forEach((cam) => bounds.extend([cam.lng, cam.lat]));
        mapRef.current.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 1000 });
      }
    });
  }, [cameras, mapLoaded]);

  const handleImport = async () => {
    if (!importSource || !importUrl) return;
    setImporting(true);
    try {
      const { data } = await api.post('/cctvs/import', { source: importSource, url: importUrl });
      if (data.success) {
        setSnackbar({
          open: true,
          message: `Imported ${data.data.imported} new, ${data.data.updated} updated (total: ${data.data.total})`,
          severity: 'success',
        });
        setImportOpen(false);
        setImportSource('');
        setImportUrl('');
        fetchCameras();
        fetchSources();
      }
    } catch (err: any) {
      setSnackbar({
        open: true,
        message: err.response?.data?.error?.message || 'Import failed',
        severity: 'error',
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <DashboardLayout>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CctvIcon color="primary" />
          <Typography variant="h5" fontWeight={600}>CCTV Cameras</Typography>
          <Chip label={cameras.length} size="small" color="primary" sx={{ ml: 1 }} />
        </Box>
        <Button variant="outlined" startIcon={<ImportIcon />} onClick={() => setImportOpen(true)}>
          Import CSV
        </Button>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField
          size="small"
          placeholder="Search cameras..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
          sx={{ minWidth: 250 }}
        />
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Source</InputLabel>
          <Select
            value={sourceFilter}
            label="Source"
            onChange={(e) => setSourceFilter(e.target.value)}
          >
            <MenuItem value="">All Sources</MenuItem>
            {sources.map((s) => (
              <MenuItem key={s} value={s}>{s}</MenuItem>
            ))}
          </Select>
        </FormControl>
      </Paper>

      {/* Map */}
      <Paper sx={{ height: 'calc(100dvh - 280px)', minHeight: 400, position: 'relative', overflow: 'hidden', borderRadius: 2 }}>
        {mapError ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 4 }}>
            <Typography color="text.secondary">{mapError}</Typography>
          </Box>
        ) : (
          <>
            <div ref={mapContainer} style={{ width: '100%', height: '100%' }} />
            {(loading || !mapLoaded) && (
              <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
                <CircularProgress />
              </Box>
            )}
          </>
        )}
      </Paper>

      {/* Stream Dialog */}
      <ResponsiveDialog
        open={streamOpen}
        onClose={() => setStreamOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CctvIcon />
            <Typography variant="h6">{selectedCamera?.name}</Typography>
          </Box>
          <IconButton onClick={() => setStreamOpen(false)} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {selectedCamera && (
            <Box>
              <Box sx={{ mb: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Chip label={selectedCamera.source} size="small" />
                <Chip
                  label={selectedCamera.status}
                  size="small"
                  color={selectedCamera.status === 'online' ? 'success' : selectedCamera.status === 'offline' ? 'error' : 'warning'}
                />
                <Chip label={selectedCamera.cctvId} size="small" variant="outlined" />
              </Box>
              <AdaptiveHlsPlayer key={selectedCamera._id} url={selectedCamera.streamUrl} />
            </Box>
          )}
        </DialogContent>
      </ResponsiveDialog>

      {/* Import Dialog */}
      <ResponsiveDialog open={importOpen} onClose={() => setImportOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Import CCTV from CSV</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <TextField
            label="Source Name"
            placeholder="e.g. pattaya, udonthani"
            value={importSource}
            onChange={(e) => setImportSource(e.target.value)}
            fullWidth
          />
          <TextField
            label="CSV URL"
            placeholder="https://raw.githubusercontent.com/..."
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            fullWidth
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImportOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleImport}
            disabled={importing || !importSource || !importUrl}
          >
            {importing ? <CircularProgress size={20} /> : 'Import'}
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={5000}
        onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
      >
        <Alert
          severity={snackbar.severity}
          onClose={() => setSnackbar((s) => ({ ...s, open: false }))}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </DashboardLayout>
  );
}
