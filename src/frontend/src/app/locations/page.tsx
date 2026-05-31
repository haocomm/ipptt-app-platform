'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  TextField,
  InputAdornment,
  Slider,
  Typography,
  IconButton,
  Chip,
  Tabs,
  Tab,
  Button,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  Divider,
  Tooltip,
  Badge,
} from '@mui/material';
import { ResponsiveDialog } from '@/components/layout/ResponsiveDialog';
import {
  Search as SearchIcon,
  ChevronLeft as ChevronLeftIcon,
  Delete as DeleteIcon,
  Notifications as AlertIcon,
  FenceOutlined as GeofenceIcon,
  Circle as CircleIcon,
  Pentagon as PolygonIcon,
  Login as EnterIcon,
  Logout as ExitIcon,
} from '@mui/icons-material';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DeviceMap } from '@/components/maps/DeviceMap';
import { MapFabs } from '@/components/maps/MapFabs';
import { DeviceBottomSheet } from '@/components/locations/DeviceBottomSheet';
import { StalenessIndicator } from '@/components/shared/StalenessIndicator';
import { useLocations, DevicePosition } from '@/lib/hooks/useLocations';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import api from '@/lib/api';
import { DeviceAssignmentDialog } from '@/components/locations/DeviceAssignmentDialog';
import { useGeofenceAlerts } from '@/lib/hooks/useGeofenceAlerts';

const SIDEBAR_WIDTH = 300;

interface Geofence {
  id: number;
  name: string;
  area: string;
  description?: string;
  deviceCount?: number;  // NEW: from /device-counts endpoint
}

interface GeofenceAlert {
  _id: string;
  type: 'geofenceEnter' | 'geofenceExit';
  deviceName: string;
  geofenceName: string;
  latitude: number;
  longitude: number;
  speed: number;
  eventTime: string;
}

export default function LocationsPage() {
  const { positions, loading, isStale, lastUpdated } = useLocations();
  const [search, setSearch] = useState('');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const isMobile = useIsMobile();

  // Tab state: 0=Devices, 1=Geofences, 2=Alerts
  const [tab, setTab] = useState(0);

  // Bottom sheet state
  const [sheetState, setSheetState] = useState<'collapsed' | 'expanded' | 'full'>('collapsed');

  // Geofence state
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [geofenceLoading, setGeofenceLoading] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newGeofence, setNewGeofence] = useState({ name: '', type: 'circle' as 'circle' | 'polygon', lat: '', lng: '', radius: '500', deviceIds: [] as number[] });
  const [deviceAssignmentOpen, setDeviceAssignmentOpen] = useState(false);
  const [showZeroDeviceWarning, setShowZeroDeviceWarning] = useState(false);
  const [drawMode, setDrawMode] = useState<'none' | 'circle' | 'polygon'>('none');
  const [drawnPolygonCoords, setDrawnPolygonCoords] = useState<[number, number][]>([]);
  const [circlePreview, setCirclePreview] = useState<{ lat: number; lng: number; radius: number } | null>(null);
  const [deleteGeofence, setDeleteGeofence] = useState<{ id: number; name: string } | null>(null);

  // Alert state
  const [alertsLoading, setAlertsLoading] = useState(false);

  // Snackbar
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false, message: '', severity: 'success',
  });

  // Real-time geofence alerts via Socket.IO
  const {
    alerts: realtimeAlerts,
    latestToast,
    dismissToast,
    loading: alertsLoadingRt,
    isConnected: alertsSocketConnected,
  } = useGeofenceAlerts();

  // Fly-to state for the map
  const [flyToCoords, setFlyToCoords] = useState<{ lng: number; lat: number } | null>(null);

  const filtered = positions.filter((p) =>
    p.deviceName.toLowerCase().includes(search.toLowerCase()),
  );

  const handleDeviceClick = (pos: DevicePosition) => {
    setSelectedDeviceId(pos.deviceId);
    if (isMobile) setSidebarOpen(false);
  };

  // Fetch geofences
  const fetchGeofences = useCallback(async () => {
    setGeofenceLoading(true);
    try {
      const [geofencesRes, countsRes] = await Promise.all([
        api.get('/geofences'),
        api.get('/geofences/device-counts').catch(() => null),
      ]);

      if (geofencesRes.data.success) {
        const counts = countsRes?.data?.success ? countsRes.data.data : {};
        const withCounts = (geofencesRes.data.data ?? []).map((gf: any) => ({
          ...gf,
          deviceCount: counts[gf.id] ?? 0,
        }));
        setGeofences(withCounts);
      }
    } catch { /* ignore */ } finally {
      setGeofenceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 1) fetchGeofences();
  }, [tab, fetchGeofences]);

  // Start drawing on map
  const startDrawing = (type: 'circle' | 'polygon') => {
    setNewGeofence((s) => ({ ...s, type, lat: '', lng: '' }));
    setDrawnPolygonCoords([]);
    setDrawMode(type);
    setSnackbar({
      open: true,
      message: type === 'circle'
        ? 'Click on the map to pick the center point'
        : 'Click on the map to draw polygon points, then click "Save" when done',
      severity: 'success',
    });
  };

  // Map click handler for circle center
  const handleMapClick = useCallback((lngLat: { lng: number; lat: number }) => {
    setNewGeofence((s) => ({ ...s, lat: lngLat.lat.toFixed(6), lng: lngLat.lng.toFixed(6) }));
    setCirclePreview({ lat: lngLat.lat, lng: lngLat.lng, radius: 500 });
    setDrawMode('none');
    setCreateOpen(true);
  }, []);

  // Polygon drawn handler
  const handlePolygonDrawn = useCallback((coords: [number, number][]) => {
    setDrawnPolygonCoords(coords);
    setDrawMode('none');
    setCreateOpen(true);
  }, []);

  // Create geofence
  const executeCreateGeofence = async () => {
    try {
      let area = '';
      if (newGeofence.type === 'circle') {
        const lat = parseFloat(newGeofence.lat);
        const lng = parseFloat(newGeofence.lng);
        const radius = parseFloat(newGeofence.radius);
        if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
          setSnackbar({ open: true, message: 'Invalid coordinates or radius', severity: 'error' });
          return;
        }
        area = `CIRCLE (${lat} ${lng}, ${radius})`;
      } else {
        if (drawnPolygonCoords.length < 3) {
          setSnackbar({ open: true, message: 'Polygon needs at least 3 points', severity: 'error' });
          return;
        }
        const coords = [...drawnPolygonCoords, drawnPolygonCoords[0]].map(([lng, lat]) => `${lat} ${lng}`).join(', ');
        area = `POLYGON ((${coords}))`;
      }

      await api.post('/geofences', { name: newGeofence.name, area, deviceIds: newGeofence.deviceIds });
      setSnackbar({ open: true, message: `Geofence "${newGeofence.name}" created`, severity: 'success' });
      setCreateOpen(false);
      setNewGeofence({ name: '', type: 'circle', lat: '', lng: '', radius: '500', deviceIds: [] });
      setDrawnPolygonCoords([]);
      setCirclePreview(null);
      fetchGeofences();
    } catch (err: any) {
      setSnackbar({ open: true, message: err.response?.data?.error?.message || 'Failed to create geofence', severity: 'error' });
    }
  };

  const handleCreateGeofence = async () => {
    // Zero-device warning
    if (newGeofence.deviceIds.length === 0) {
      setShowZeroDeviceWarning(true);
      return;
    }
    await executeCreateGeofence();
  };

  const cancelDrawing = useCallback(() => {
    setDrawMode('none');
    setDrawnPolygonCoords([]);
    setCirclePreview(null);
  }, []);

  // Delete geofence
  const handleDeleteGeofence = async () => {
    if (!deleteGeofence) return;
    try {
      await api.delete(`/geofences/${deleteGeofence.id}`);
      setSnackbar({ open: true, message: `Geofence "${deleteGeofence.name}" deleted`, severity: 'success' });
      fetchGeofences();
    } catch {
      setSnackbar({ open: true, message: 'Failed to delete geofence', severity: 'error' });
    }
    setDeleteGeofence(null);
  };

  // Parse geofence area for display
  const parseGeofenceInfo = (area: string) => {
    if (area.startsWith('CIRCLE')) {
      const match = area.match(/CIRCLE\s*\(\s*([\d.-]+)\s+([\d.-]+)\s*,\s*([\d.-]+)\s*\)/);
      if (match) return { type: 'Circle', detail: `r=${parseFloat(match[3]).toFixed(0)}m` };
    } else if (area.startsWith('POLYGON')) {
      const coords = area.match(/[\d.-]+\s+[\d.-]+/g);
      return { type: 'Polygon', detail: `${(coords?.length || 1) - 1} points` };
    }
    return { type: 'Unknown', detail: '' };
  };

  const sidebar = (
    <Box sx={{ width: SIDEBAR_WIDTH, height: '100%', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper' }}>
      <Box sx={{ px: 1, pt: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={{ minHeight: 36, '& .MuiTab-root': { minHeight: 36, py: 0.5, fontSize: '0.75rem' } }}>
          <Tab label="Devices" />
          <Tab label="Geofences" />
          <Tab label={
            <Badge badgeContent={realtimeAlerts.length} color="error" max={99} sx={{ '& .MuiBadge-badge': { fontSize: '0.6rem', minWidth: 16, height: 16 } }}>
              Alerts
            </Badge>
          } />
        </Tabs>
        {isMobile && (
          <IconButton size="small" onClick={() => setSidebarOpen(false)}>
            <ChevronLeftIcon />
          </IconButton>
        )}
      </Box>

      <Divider />

      {/* Tab 0: Devices */}
      {tab === 0 && (
        <>
          <Box sx={{ px: 1.5, py: 1 }}>
            <TextField
              placeholder="Search devices..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              size="small"
              fullWidth
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>,
                },
              }}
            />
          </Box>
          <List dense sx={{ flex: 1, overflow: 'auto' }}>
            {filtered.length === 0 ? (
              <ListItem>
                <ListItemText primary="No devices found" primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }} />
              </ListItem>
            ) : (
              filtered.map((pos) => (
                <ListItemButton
                  key={pos.deviceId}
                  selected={selectedDeviceId === pos.deviceId}
                  onClick={() => handleDeviceClick(pos)}
                  sx={{ borderRadius: 1, mx: 0.5 }}
                >
                  <Box sx={{
                    width: 8, height: 8, borderRadius: '50%', mr: 1.5,
                    bgcolor: pos.status === 'online' ? 'success.main' : 'error.main',
                  }} />
                  <ListItemText
                    primary={pos.deviceName}
                    secondary={`${pos.speed.toFixed(1)} km/h`}
                    primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
                    secondaryTypographyProps={{ variant: 'caption' }}
                  />
                  <Chip label={pos.status} size="small" color={pos.status === 'online' ? 'success' : 'error'} sx={{ height: 20, fontSize: '0.65rem' }} />
                </ListItemButton>
              ))
            )}
          </List>
        </>
      )}

      {/* Tab 1: Geofences */}
      {tab === 1 && (
        <>
          <Box sx={{ px: 1.5, py: 1, display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              size="small"
              fullWidth
              startIcon={<CircleIcon />}
              onClick={() => startDrawing('circle')}
            >
              Circle
            </Button>
            <Button
              variant="contained"
              size="small"
              fullWidth
              startIcon={<PolygonIcon />}
              onClick={() => startDrawing('polygon')}
            >
              Polygon
            </Button>
          </Box>
          <List dense sx={{ flex: 1, overflow: 'auto' }}>
            {geofenceLoading ? (
              <ListItem><ListItemText primary="Loading..." primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }} /></ListItem>
            ) : geofences.length === 0 ? (
              <ListItem><ListItemText primary="No geofences yet" primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }} /></ListItem>
            ) : (
              geofences.map((gf) => {
                const info = parseGeofenceInfo(gf.area);
                return (
                  <ListItemButton key={gf.id} sx={{ borderRadius: 1, mx: 0.5 }}>
                    <Box sx={{ mr: 1, color: 'primary.main' }}>
                      {info.type === 'Circle' ? <CircleIcon fontSize="small" /> : <PolygonIcon fontSize="small" />}
                    </Box>
                    <ListItemText
                      primary={gf.name}
                      secondary={`${info.type} · ${info.detail}`}
                      primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
                      secondaryTypographyProps={{ variant: 'caption' }}
                    />
                    <Chip
                      label={`${gf.deviceCount ?? 0} device${gf.deviceCount !== 1 ? 's' : ''} assigned`}
                      size="small"
                      variant="outlined"
                      color={gf.deviceCount && gf.deviceCount > 0 ? 'default' : 'warning'}
                      sx={{ height: 20, fontSize: '0.65rem', ml: 0.5, mr: 0.5 }}
                    />
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={(e) => { e.stopPropagation(); setDeleteGeofence({ id: gf.id, name: gf.name }); }}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </ListItemButton>
                );
              })
            )}
          </List>
        </>
      )}

      {/* Tab 2: Alerts */}
      {tab === 2 && (
        <List dense sx={{ flex: 1, overflow: 'auto' }}>
          {alertsLoadingRt && realtimeAlerts.length === 0 ? (
            <ListItem><ListItemText primary="Loading..." primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }} /></ListItem>
          ) : realtimeAlerts.length === 0 ? (
            <ListItem><ListItemText primary="No alerts yet" primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }} /></ListItem>
          ) : (
            realtimeAlerts.map((alert) => (
              <ListItem key={alert._id} sx={{ borderRadius: 1, mx: 0.5, py: 0.5 }}>
                <Box sx={{ mr: 1, color: alert.type === 'geofenceEnter' ? 'success.main' : 'error.main' }}>
                  {alert.type === 'geofenceEnter' ? <EnterIcon fontSize="small" /> : <ExitIcon fontSize="small" />}
                </Box>
                <ListItemText
                  primary={
                    <Typography variant="body2" fontWeight={500}>
                      {alert.deviceName}
                      <Chip
                        label={alert.type === 'geofenceEnter' ? 'ENTERED' : 'EXITED'}
                        size="small"
                        color={alert.type === 'geofenceEnter' ? 'success' : 'error'}
                        sx={{ ml: 0.5, height: 18, fontSize: '0.6rem' }}
                      />
                    </Typography>
                  }
                  secondary={
                    <Typography variant="caption" color="text.secondary">
                      {alert.geofenceName} · {new Date(alert.eventTime).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}
                    </Typography>
                  }
                />
              </ListItem>
            ))
          )}
        </List>
      )}
    </Box>
  );

  return (
    <DashboardLayout title="Users Location" layoutVariant={isMobile ? 'fullscreen' : 'default'}>
      <Box sx={{
        display: 'flex',
        height: isMobile ? '100%' : 'calc(100dvh - 140px)',
        mx: isMobile ? 0 : -3,
        mb: isMobile ? 0 : -3,
        position: 'relative',
      }}>
        {/* Desktop sidebar only */}
        {!isMobile && sidebarOpen && sidebar}

        {/* Map */}
        <Box sx={{ flex: 1, position: 'relative' }}>
          {isMobile && (
            <MapFabs
              onLocateMe={() => {
                if ('geolocation' in navigator) {
                  navigator.geolocation.getCurrentPosition(
                    () => {},
                    () => {},
                    { enableHighAccuracy: true },
                  );
                }
              }}
              onToggleLayers={() => {}}
              onDrawGeofence={() => startDrawing('circle')}
              drawMode={drawMode}
            />
          )}
          <DeviceMap
            positions={positions}
            loading={loading}
            selectedDeviceId={selectedDeviceId}
            onMarkerClick={(pos) => setSelectedDeviceId(pos.deviceId)}
            geofences={geofences}
            drawMode={drawMode}
            onMapClick={handleMapClick}
            onPolygonDrawn={handlePolygonDrawn}
            onCancelDraw={cancelDrawing}
            flyToLngLat={flyToCoords}
            circlePreview={circlePreview}
          />
          {isStale && (
            <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 10 }}>
              <StalenessIndicator lastUpdated={lastUpdated} loading={loading} />
            </Box>
          )}
        </Box>
      </Box>

      {/* Mobile bottom sheet */}
      {isMobile && (
        <DeviceBottomSheet
          sheetState={sheetState}
          onSheetStateChange={setSheetState}
          tab={tab}
          onTabChange={(_, v) => setTab(v)}
          devices={filtered}
          geofences={geofences}
          geofenceLoading={geofenceLoading}
          alerts={realtimeAlerts}
          alertsLoading={alertsLoadingRt}
          selectedDeviceId={selectedDeviceId}
          onDeviceClick={handleDeviceClick}
          onDrawCircle={() => startDrawing('circle')}
          onDrawPolygon={() => startDrawing('polygon')}
          onDeleteGeofence={(gf) => setDeleteGeofence(gf)}
        />
      )}

      {/* Create Geofence Dialog */}
      <ResponsiveDialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Create {newGeofence.type === 'circle' ? 'Circle' : 'Polygon'} Geofence</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
          <TextField
            label="Zone Name"
            value={newGeofence.name}
            onChange={(e) => setNewGeofence((s) => ({ ...s, name: e.target.value }))}
            fullWidth
            autoFocus
          />

          {newGeofence.type === 'circle' ? (
            <>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <TextField label="Latitude" value={newGeofence.lat} fullWidth slotProps={{ input: { readOnly: true } }} />
                <TextField label="Longitude" value={newGeofence.lng} fullWidth slotProps={{ input: { readOnly: true } }} />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                    Radius (meters)
                  </Typography>
                  <Slider
                    value={Number(newGeofence.radius) || 500}
                    onChange={(_, val) => {
                      const v = val as number;
                      setNewGeofence((s) => ({ ...s, radius: String(v) }));
                      setCirclePreview((prev) => prev ? { ...prev, radius: v } : null);
                    }}
                    min={50}
                    max={2000}
                    step={50}
                    valueLabelDisplay="auto"
                    valueLabelFormat={(v) => `${v}m`}
                    marks={[
                      { value: 50, label: '50m' },
                      { value: 100 },
                      { value: 250 },
                      { value: 500, label: '500m' },
                      { value: 1000, label: '1km' },
                      { value: 1500 },
                      { value: 2000, label: '2km' },
                    ]}
                    sx={{
                      color: 'primary.main',
                      '& .MuiSlider-rail': { bgcolor: 'rgba(255,255,255,0.15)' },
                      '& .MuiSlider-thumb': { color: 'primary.main' },
                    }}
                  />
                </Box>
                <TextField
                  type="number"
                  value={newGeofence.radius}
                  onChange={(e) => {
                    const v = e.target.value;
                    setNewGeofence((s) => ({ ...s, radius: v }));
                    const num = Number(v);
                    if (!isNaN(num) && num >= 50 && num <= 2000) {
                      setCirclePreview((prev) => prev ? { ...prev, radius: num } : null);
                    }
                  }}
                  slotProps={{
                    input: {
                      endAdornment: <InputAdornment position="end">m</InputAdornment>,
                    },
                    htmlInput: {
                      min: 50,
                      max: 2000,
                      step: 50,
                    },
                  }}
                  sx={{ width: 120 }}
                />
              </Box>
              <Typography variant="caption" color="text.secondary">
                Adjust the slider or enter a precise value
              </Typography>
            </>
          ) : (
            <Box>
              <Typography variant="body2" color="text.secondary">
                {drawnPolygonCoords.length} points drawn on map
              </Typography>
              {drawnPolygonCoords.length < 3 && (
                <Typography variant="caption" color="error">
                  Minimum 3 points required.
                </Typography>
              )}
            </Box>
          )}
        </DialogContent>
        <Box sx={{ mt: 1 }}>
          <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
            Assigned Devices
          </Typography>
          <Button
            variant="outlined"
            size="small"
            fullWidth
            onClick={() => setDeviceAssignmentOpen(true)}
          >
            {newGeofence.deviceIds.length > 0
              ? `${newGeofence.deviceIds.length} device(s) selected`
              : 'Select devices (optional)'}
          </Button>
        </Box>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleCreateGeofence}
            disabled={!newGeofence.name || (newGeofence.type === 'polygon' && drawnPolygonCoords.length < 3)}
          >
            Create
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      <DeviceAssignmentDialog
        key={deviceAssignmentOpen ? 'open' : 'closed'}
        open={deviceAssignmentOpen}
        onClose={() => setDeviceAssignmentOpen(false)}
        devices={positions}
        selectedIds={newGeofence.deviceIds}
        onConfirm={(ids) => setNewGeofence(s => ({ ...s, deviceIds: ids }))}
      />

      {/* Zero-device warning dialog */}
      <ResponsiveDialog open={showZeroDeviceWarning} onClose={() => setShowZeroDeviceWarning(false)} maxWidth="xs" fullWidth>
        <DialogTitle>No Devices Assigned</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 1 }}>
            No devices selected for this geofence.
          </Alert>
          <Typography variant="body2" color="text.secondary">
            A geofence with no assigned devices will NOT trigger any events.
            You can assign devices later via the geofence editor.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowZeroDeviceWarning(false)}>Go Back</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={async () => {
              setShowZeroDeviceWarning(false);
              await executeCreateGeofence();
            }}
          >
            Create Anyway
          </Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Delete Geofence Confirmation */}
      <ResponsiveDialog open={!!deleteGeofence} onClose={() => setDeleteGeofence(null)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>Delete geofence <strong>{deleteGeofence?.name}</strong>?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteGeofence(null)}>Cancel</Button>
          <Button onClick={handleDeleteGeofence} color="error" variant="contained">Delete</Button>
        </DialogActions>
      </ResponsiveDialog>

      {/* Snackbar */}
      <Snackbar open={snackbar.open} autoHideDuration={5000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} onClose={() => setSnackbar((s) => ({ ...s, open: false }))} variant="filled">
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Geofence Alert Toast Snackbar */}
      <Snackbar
        open={latestToast !== null}
        autoHideDuration={8000}
        onClose={() => dismissToast()}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ mt: 7 }}
      >
        <Alert
          severity={latestToast?.type === 'geofenceEnter' ? 'success' : 'error'}
          variant="filled"
          onClose={() => dismissToast()}
          action={
            latestToast ? (
              <Button
                color="inherit"
                size="small"
                onClick={() => {
                  setFlyToCoords({ lng: latestToast.longitude, lat: latestToast.latitude });
                  dismissToast();
                }}
              >
                View on Map
              </Button>
            ) : undefined
          }
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <Typography variant="body2" fontWeight={600}>
              {latestToast?.deviceName}
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.9 }}>
              {latestToast?.geofenceName} · {latestToast?.type === 'geofenceEnter' ? 'ENTERED' : 'EXITED'}
            </Typography>
          </Box>
        </Alert>
      </Snackbar>
    </DashboardLayout>
  );
}
