'use client';

import { useState } from 'react';
import {
  Box,
  SwipeableDrawer,
  Tabs,
  Tab,
  Badge,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
  Chip,
  TextField,
  InputAdornment,
  IconButton,
  Tooltip,
  Divider,
} from '@mui/material';
import {
  Search as SearchIcon,
  Circle as CircleIcon,
  Pentagon as PolygonIcon,
  Delete as DeleteIcon,
  Login as EnterIcon,
  Logout as ExitIcon,
  Add as AddIcon,
} from '@mui/icons-material';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import type { DevicePosition } from '@/lib/hooks/useLocations';

interface Geofence {
  id: number;
  name: string;
  area: string;
  description?: string;
  deviceCount?: number;  // NEW: from parent enriched state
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

export interface DeviceBottomSheetProps {
  sheetState: 'collapsed' | 'expanded' | 'full';
  onSheetStateChange: (state: 'collapsed' | 'expanded' | 'full') => void;
  tab: number;
  onTabChange: (event: React.SyntheticEvent, tab: number) => void;
  devices: DevicePosition[];
  geofences: Geofence[];
  geofenceLoading: boolean;
  alerts: GeofenceAlert[];
  alertsLoading: boolean;
  selectedDeviceId: string | null;
  onDeviceClick: (pos: DevicePosition) => void;
  onDrawCircle: () => void;
  onDrawPolygon: () => void;
  onDeleteGeofence: (gf: { id: number; name: string }) => void;
}

export function DeviceBottomSheet({
  sheetState,
  onSheetStateChange,
  tab,
  onTabChange,
  devices,
  geofences,
  geofenceLoading,
  alerts,
  alertsLoading,
  selectedDeviceId,
  onDeviceClick,
  onDrawCircle,
  onDrawPolygon,
  onDeleteGeofence,
}: DeviceBottomSheetProps) {
  const isMobile = useIsMobile();
  const [search, setSearch] = useState('');

  const iOS =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent);

  if (!isMobile) return null;

  const isOpen = sheetState !== 'collapsed';

  const filtered = devices.filter((p) =>
    p.deviceName.toLowerCase().includes(search.toLowerCase()),
  );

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

  const drawerHeight =
    sheetState === 'expanded' ? '60vh' :
    sheetState === 'full' ? '90vh' :
    '56px';

  return (
    <SwipeableDrawer
      anchor="bottom"
      open={isOpen}
      onClose={() => onSheetStateChange('collapsed')}
      onOpen={() => onSheetStateChange('expanded')}
      disableBackdropTransition={!iOS}
      disableDiscovery={iOS}
      hysteresis={0.4}
      swipeAreaWidth={40}
      ModalProps={{
        keepMounted: true,
        slotProps: {
          backdrop: {
            sx: { bgcolor: sheetState === 'collapsed' ? 'transparent' : 'rgba(0,0,0,0.3)' },
          },
        },
      }}
      sx={{
        '& .MuiDrawer-paper': {
          height: drawerHeight,
          transition: 'height 0.3s ease',
          borderTopLeftRadius: 16,
          borderTopRightRadius: 16,
          overflow: 'visible',
        },
      }}
    >
      {/* Drag handle */}
      <Box
        sx={{
          py: 1,
          display: 'flex',
          justifyContent: 'center',
          cursor: 'grab',
          touchAction: 'none',
        }}
        onPointerDown={() => {}}
      >
        <Box sx={{ width: 32, height: 4, bgcolor: 'text.disabled', borderRadius: 2 }} />
      </Box>

      {/* Peek label (visible when collapsed) */}
      {sheetState === 'collapsed' && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ textAlign: 'center', pb: 1 }}
        >
          {devices.length} devices
        </Typography>
      )}

      {/* Tab bar (visible when expanded) */}
      {sheetState !== 'collapsed' && (
        <>
          <Tabs
            value={tab}
            onChange={onTabChange}
            variant="fullWidth"
            sx={{
              minHeight: 36,
              '& .MuiTab-root': { minHeight: 36, py: 0.5, fontSize: '0.75rem' },
            }}
          >
            <Tab label="Devices" />
            <Tab label="Geofences" />
            <Tab
              label={
                <Badge
                  badgeContent={alerts.length}
                  color="error"
                  max={99}
                  sx={{ '& .MuiBadge-badge': { fontSize: '0.6rem', minWidth: 16, height: 16 } }}
                >
                  Alerts
                </Badge>
              }
            />
          </Tabs>
          <Divider />
        </>
      )}

      {/* Tab content */}
      {sheetState !== 'collapsed' && (
        <Box sx={{ flex: 1, overflow: 'auto', pb: 'env(safe-area-inset-bottom, 0px)' }}>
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
                      startAdornment: (
                        <InputAdornment position="start">
                          <SearchIcon fontSize="small" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              </Box>
              <List dense sx={{ flex: 1 }}>
                {filtered.length === 0 ? (
                  <ListItem>
                    <ListItemText
                      primary="No devices found"
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                  </ListItem>
                ) : (
                  filtered.map((pos) => (
                    <ListItemButton
                      key={pos.deviceId}
                      selected={selectedDeviceId === pos.deviceId}
                      onClick={() => onDeviceClick(pos)}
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
                      <Chip
                        label={pos.status}
                        size="small"
                        color={pos.status === 'online' ? 'success' : 'error'}
                        sx={{ height: 20, fontSize: '0.65rem' }}
                      />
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
                <Tooltip title="Draw circle geofence">
                  <IconButton size="small" color="primary" onClick={onDrawCircle}>
                    <CircleIcon />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Draw polygon geofence">
                  <IconButton size="small" color="primary" onClick={onDrawPolygon}>
                    <PolygonIcon />
                  </IconButton>
                </Tooltip>
              </Box>
              <List dense sx={{ flex: 1, overflow: 'auto' }}>
                {geofenceLoading ? (
                  <ListItem>
                    <ListItemText
                      primary="Loading..."
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                  </ListItem>
                ) : geofences.length === 0 ? (
                  <ListItem>
                    <ListItemText
                      primary="No geofences yet"
                      primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                    />
                  </ListItem>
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
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteGeofence({ id: gf.id, name: gf.name });
                            }}
                          >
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
              {alertsLoading && alerts.length === 0 ? (
                <ListItem>
                  <ListItemText
                    primary="Loading..."
                    primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                  />
                </ListItem>
              ) : alerts.length === 0 ? (
                <ListItem>
                  <ListItemText
                    primary="No alerts yet"
                    primaryTypographyProps={{ variant: 'body2', color: 'text.secondary' }}
                  />
                </ListItem>
              ) : (
                alerts.map((alert) => (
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
      )}
    </SwipeableDrawer>
  );
}
