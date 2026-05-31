'use client';

import { Box, Fab, Tooltip, CircularProgress } from '@mui/material';
import {
  Menu as MenuIcon,
  MyLocation as MyLocationIcon,
  Layers as LayersIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import { useIsMobile } from '@/lib/hooks/useIsMobile';

interface MapFabsProps {
  onBack?: () => void;
  onLocateMe?: () => void;
  onToggleLayers?: () => void;
  onDrawGeofence?: () => void;
  drawMode?: 'none' | 'circle' | 'polygon';
  locating?: boolean;
}

export function MapFabs({
  onBack,
  onLocateMe,
  onToggleLayers,
  onDrawGeofence,
  drawMode = 'none',
  locating = false,
}: MapFabsProps) {
  const isMobile = useIsMobile();
  const isDrawing = drawMode !== 'none';
  const bottomSheetOffset = isMobile ? 56 : 0;

  const bottomRightBase = `calc(${bottomSheetOffset}px + 16px + env(safe-area-inset-bottom, 0px))`;

  return (
    <Box
      sx={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: 'none',
        zIndex: 5,
      }}
    >
      {/* Top-left: Menu / Back */}
      <Tooltip title="Back to devices" arrow>
        <Fab
          size="small"
          color="primary"
          aria-label="Back to devices"
          onClick={onBack}
          sx={{
            position: 'absolute',
            top: 'env(safe-area-inset-top, 16px)',
            left: 16,
            pointerEvents: 'auto',
          }}
        >
          <MenuIcon />
        </Fab>
      </Tooltip>

      {/* Bottom-right: Draw Geofence (topmost in stack) */}
      <Tooltip title="Draw geofence" arrow>
        <Fab
          size="small"
          color={isDrawing ? 'secondary' : 'primary'}
          aria-label="Draw geofence"
          onClick={onDrawGeofence}
          sx={{
            position: 'absolute',
            bottom: `calc(${bottomRightBase} + 112px)`,
            right: 16,
            pointerEvents: 'auto',
          }}
        >
          <EditIcon />
        </Fab>
      </Tooltip>

      {/* Bottom-right: Layers */}
      <Tooltip title="Toggle layers" arrow>
        <Fab
          size="small"
          color="primary"
          aria-label="Toggle layers"
          onClick={onToggleLayers}
          sx={{
            position: 'absolute',
            bottom: `calc(${bottomRightBase} + 56px)`,
            right: 16,
            pointerEvents: 'auto',
          }}
        >
          <LayersIcon />
        </Fab>
      </Tooltip>

      {/* Bottom-right: Locate Me (lowest in stack) */}
      <Tooltip title="Locate me" arrow>
        <Fab
          size="small"
          color="primary"
          aria-label="Locate me"
          onClick={onLocateMe}
          disabled={locating}
          sx={{
            position: 'absolute',
            bottom: bottomRightBase,
            right: 16,
            pointerEvents: 'auto',
          }}
        >
          {locating ? <CircularProgress size={20} color="inherit" /> : <MyLocationIcon />}
        </Fab>
      </Tooltip>
    </Box>
  );
}
