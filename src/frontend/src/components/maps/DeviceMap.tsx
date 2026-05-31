'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Box, CircularProgress, Typography, Button, Chip } from '@mui/material';
import { Close as CloseIcon } from '@mui/icons-material';
import type { DevicePosition } from '@/lib/hooks/useLocations';
import { useIsMobile } from '@/lib/hooks/useIsMobile';
import 'mapbox-gl/dist/mapbox-gl.css';

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

interface Geofence {
  id: number;
  name: string;
  area: string;
}

interface DeviceMapProps {
  positions: DevicePosition[];
  loading: boolean;
  selectedDeviceId?: string | null;
  onMarkerClick?: (position: DevicePosition) => void;
  geofences?: Geofence[];
  drawMode?: 'none' | 'circle' | 'polygon';
  onMapClick?: (lngLat: { lng: number; lat: number }) => void;
  onPolygonDrawn?: (coords: [number, number][]) => void;
  onCancelDraw?: () => void;
  flyToLngLat?: { lng: number; lat: number } | null;
  circlePreview?: { lat: number; lng: number; radius: number } | null;
}

// Parse Traccar geofence area string to GeoJSON
function parseGeofenceArea(area: string): GeoJSON.Geometry | null {
  // CIRCLE (lat lng, radius)
  const circleMatch = area.match(/CIRCLE\s*\(\s*([\d.-]+)\s+([\d.-]+)\s*,\s*([\d.-]+)\s*\)/);
  if (circleMatch) {
    const lat = parseFloat(circleMatch[1]);
    const lng = parseFloat(circleMatch[2]);
    const radius = parseFloat(circleMatch[3]);
    // Convert circle to polygon (64 points)
    const points = 64;
    const coords: [number, number][] = [];
    for (let i = 0; i <= points; i++) {
      const angle = (i / points) * 2 * Math.PI;
      const dx = (radius / 111320) * Math.cos(angle);
      const dy = (radius / (111320 * Math.cos((lat * Math.PI) / 180))) * Math.sin(angle);
      coords.push([lng + dy, lat + dx]);
    }
    return { type: 'Polygon', coordinates: [coords] };
  }

  // POLYGON ((lat1 lng1, lat2 lng2, ...))
  const polyMatch = area.match(/POLYGON\s*\(\((.*?)\)\)/);
  if (polyMatch) {
    const pairs = polyMatch[1].split(',').map((s) => s.trim().split(/\s+/).map(Number));
    const coords = pairs.map(([lat, lng]) => [lng, lat] as [number, number]);
    if (coords.length >= 3) {
      return { type: 'Polygon', coordinates: [coords] };
    }
  }

  return null;
}

export function DeviceMap({ positions, loading, selectedDeviceId, onMarkerClick, geofences = [], drawMode = 'none', onMapClick, onPolygonDrawn, onCancelDraw, flyToLngLat, circlePreview }: DeviceMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<Map<string, any>>(new Map());
  const drawRef = useRef<any>(null);
  const onMapClickRef = useRef(onMapClick);
  const onPolygonDrawnRef = useRef(onPolygonDrawn);
  onMapClickRef.current = onMapClick;
  onPolygonDrawnRef.current = onPolygonDrawn;
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const isMobile = useIsMobile();
  const [polygonVertexCount, setPolygonVertexCount] = useState(0);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
    if (!token) {
      setMapError('Mapbox access token not configured. Set NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN in your environment.');
      return;
    }

    let cancelled = false;

    import('mapbox-gl').then((mapboxgl) => {
      if (cancelled || !mapContainer.current) return;

      mapboxgl.default.accessToken = token;

      const map = new mapboxgl.default.Map({
        container: mapContainer.current,
        style: 'mapbox://styles/mapbox/dark-v11',
        center: [100.5018, 13.7563],
        zoom: 10,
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
      if (!cancelled) {
        setMapError('Failed to load Mapbox GL. Check your internet connection and access token.');
      }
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
      const currentIds = new Set(positions.map((p) => p.deviceId));

      // Remove stale markers
      markersRef.current.forEach((marker, id) => {
        if (!currentIds.has(id)) {
          marker.remove();
          markersRef.current.delete(id);
        }
      });

      // Add/update markers
      positions.forEach((pos) => {
        const existing = markersRef.current.get(pos.deviceId);

        if (existing) {
          existing.setLngLat([pos.lng, pos.lat]);
        } else {
          const isOnline = pos.status === 'online';
          const color = isOnline ? '#66BB6A' : '#EF5350';
          const pulse = isOnline ? 'animation:pulse 2s infinite;' : '';

          const el = document.createElement('div');
          const safeName = escapeHtml(pos.deviceName);
          const safeStatus = escapeHtml(pos.status);
          el.innerHTML = `
            <style>
              @keyframes pulse{0%,100%{box-shadow:0 0 0 0 ${color}80}50%{box-shadow:0 0 0 10px ${color}00}}
              .dark-popup .mapboxgl-popup-content{background:#1e1e2e;padding:0;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,0.5);}
              .dark-popup .mapboxgl-popup-tip{border-top-color:#1e1e2e;}
            </style>
            <div style="position:relative;cursor:pointer;">
              <div style="width:36px;height:36px;border-radius:50%;background:${color};border:3px solid white;${pulse}display:flex;align-items:center;justify-content:center;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
              </div>
              <div style="position:absolute;bottom:-18px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:10px;font-weight:600;color:white;background:${color};padding:1px 6px;border-radius:8px;">${safeName}</div>
            </div>
          `;

          const popup = new mapboxgl.default.Popup({ offset: 30, closeButton: false, className: 'dark-popup' }).setHTML(`
            <div style="padding:10px;min-width:180px;background:#1e1e2e;color:#e0e0e0;border-radius:8px;">
              <strong style="font-size:14px;color:#fff;">${safeName}</strong><br/>
              <span style="color:${color};font-weight:600;">${safeStatus.toUpperCase()}</span><br/>
              <small style="color:#aaa;">Lat: ${pos.lat.toFixed(5)}, Lng: ${pos.lng.toFixed(5)}</small><br/>
              <small style="color:#aaa;">Speed: ${pos.speed.toFixed(1)} km/h</small><br/>
              <small style="color:#aaa;">${new Date(pos.timestamp).toLocaleString()}</small>
            </div>
          `);

          const marker = new mapboxgl.default.Marker({ element: el, anchor: 'center' })
            .setLngLat([pos.lng, pos.lat])
            .setPopup(popup)
            .addTo(mapRef.current!);

          el.addEventListener('click', () => onMarkerClick?.(pos));

          markersRef.current.set(pos.deviceId, marker);
        }
      });

      // Auto-fit map to show all markers
      if (positions.length > 0 && !selectedDeviceId) {
        const bounds = new mapboxgl.default.LngLatBounds();
        positions.forEach((pos) => bounds.extend([pos.lng, pos.lat]));
        mapRef.current.fitBounds(bounds, { padding: 80, maxZoom: 15, duration: 1000 });
      }
    });
  }, [positions, mapLoaded, onMarkerClick, selectedDeviceId]);

  // Render geofences on map
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;

    const GEOFENCE_SOURCE = 'geofences-source';
    const GEOFENCE_FILL_LAYER = 'geofences-fill';
    const GEOFENCE_LINE_LAYER = 'geofences-line';
    const GEOFENCE_LABEL_LAYER = 'geofences-label';

    // Build GeoJSON from geofences
    const features: GeoJSON.Feature[] = [];
    for (const gf of geofences) {
      const geometry = parseGeofenceArea(gf.area);
      if (geometry) {
        features.push({
          type: 'Feature',
          properties: { name: gf.name, id: gf.id },
          geometry,
        });
      }
    }

    const geojson: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features,
    };

    // Update or add source
    const source = map.getSource(GEOFENCE_SOURCE);
    if (source) {
      source.setData(geojson);
    } else {
      map.addSource(GEOFENCE_SOURCE, { type: 'geojson', data: geojson });

      map.addLayer({
        id: GEOFENCE_FILL_LAYER,
        type: 'fill',
        source: GEOFENCE_SOURCE,
        paint: {
          'fill-color': '#42A5F5',
          'fill-opacity': 0.15,
        },
      });

      map.addLayer({
        id: GEOFENCE_LINE_LAYER,
        type: 'line',
        source: GEOFENCE_SOURCE,
        paint: {
          'line-color': '#42A5F5',
          'line-width': 2,
          'line-dasharray': [3, 2],
        },
      });

      map.addLayer({
        id: GEOFENCE_LABEL_LAYER,
        type: 'symbol',
        source: GEOFENCE_SOURCE,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 12,
          'text-anchor': 'center',
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#90CAF9',
          'text-halo-color': '#000',
          'text-halo-width': 1,
        },
      });
    }
  }, [geofences, mapLoaded]);

  // Fly to selected device
  useEffect(() => {
    if (!mapRef.current || !mapLoaded || !selectedDeviceId) return;
    const pos = positions.find((p) => p.deviceId === selectedDeviceId);
    if (pos) {
      mapRef.current.flyTo({ center: [pos.lng, pos.lat], zoom: 15, duration: 1500 });
      const marker = markersRef.current.get(selectedDeviceId);
      if (marker) marker.togglePopup();
    }
  }, [selectedDeviceId, positions, mapLoaded]);

  // Fly to alert location
  useEffect(() => {
    if (!mapRef.current || !mapLoaded || !flyToLngLat) return;
    mapRef.current.flyTo({
      center: [flyToLngLat.lng, flyToLngLat.lat],
      zoom: 14,
      duration: 1500,
    });
  }, [flyToLngLat, mapLoaded]);

  // Circle preview rendering
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;

    const SOURCE_ID = 'circle-preview-source';
    const FILL_ID = 'circle-preview-fill';
    const LINE_ID = 'circle-preview-line';
    const CENTER_ID = 'circle-preview-center';
    const LABEL_ID = 'circle-preview-label';

    let cancelled = false;

    if (circlePreview) {
      const { lat, lng, radius } = circlePreview;
      const center: [number, number] = [lng, lat];

      import('@turf/circle').then((mod) => {
        if (cancelled) return;
        const turfCircle = mod.default || mod;
        const circlePolygon = turfCircle(center, radius / 1000, { steps: 64 });

        const previewData: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: [
            circlePolygon,
            {
              type: 'Feature',
              geometry: { type: 'Point', coordinates: center },
              properties: { radius: `${Math.round(radius)}m` },
            },
          ],
        };

        const source = map.getSource(SOURCE_ID);
        if (source) {
          source.setData(previewData);
        } else {
          map.addSource(SOURCE_ID, { type: 'geojson', data: previewData });
          map.addLayer({
            id: FILL_ID, type: 'fill', source: SOURCE_ID,
            paint: { 'fill-color': '#42A5F5', 'fill-opacity': 0.15 },
          });
          map.addLayer({
            id: LINE_ID, type: 'line', source: SOURCE_ID,
            paint: { 'line-color': '#42A5F5', 'line-width': 2, 'line-dasharray': [3, 2] },
          });
          map.addLayer({
            id: CENTER_ID, type: 'circle', source: SOURCE_ID,
            filter: ['==', '$type', 'Point'],
            paint: {
              'circle-radius': 6,
              'circle-color': '#42A5F5',
              'circle-stroke-width': 2,
              'circle-stroke-color': '#ffffff',
            },
          });
          map.addLayer({
            id: LABEL_ID, type: 'symbol', source: SOURCE_ID,
            filter: ['==', '$type', 'Point'],
            layout: {
              'text-field': ['get', 'radius'],
              'text-size': 12,
              'text-anchor': 'top',
              'text-offset': [0, 1.5],
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#90CAF9',
              'text-halo-color': '#000',
              'text-halo-width': 1,
            },
          });
        }
      });
    } else {
      [FILL_ID, LINE_ID, CENTER_ID, LABEL_ID].forEach((id) => {
        try { if (map.getLayer(id)) map.removeLayer(id); } catch {}
      });
      try { if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID); } catch {}
    }

    return () => {
      cancelled = true;
    };
  }, [circlePreview, mapLoaded]);

  // Gesture management during draw mode
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) return;
    const map = mapRef.current;

    if (drawMode !== 'none') {
      map.dragPan.disable();
      map.dragRotate.disable();
      map.scrollZoom.disable();
      map.boxZoom.disable();
      map.doubleClickZoom.disable();
      map.touchZoomRotate.disable();
      map.keyboard.disable();
      map.getCanvas().style.cursor = 'crosshair';
      map.getContainer().style.touchAction = 'none';
    } else {
      map.dragPan.enable();
      map.dragRotate.enable();
      map.scrollZoom.enable();
      map.boxZoom.enable();
      map.doubleClickZoom.enable();
      map.touchZoomRotate.enable();
      map.keyboard.enable();
      map.getCanvas().style.cursor = '';
      map.getContainer().style.touchAction = '';
    }

    return () => {
      if (!mapRef.current || !mapLoaded) return;
      const cleanupMap = mapRef.current;
      cleanupMap.dragPan.enable();
      cleanupMap.dragRotate.enable();
      cleanupMap.scrollZoom.enable();
      cleanupMap.boxZoom.enable();
      cleanupMap.doubleClickZoom.enable();
      cleanupMap.touchZoomRotate.enable();
      cleanupMap.keyboard.enable();
      cleanupMap.getCanvas().style.cursor = '';
      cleanupMap.getContainer().style.touchAction = '';
    };
  }, [drawMode, mapLoaded]);

  // Handle draw mode: circle click
  useEffect(() => {
    if (!mapRef.current || !mapLoaded || drawMode !== 'circle') return;
    const map = mapRef.current;

    const handler = (e: any) => {
      onMapClickRef.current?.({ lng: e.lngLat.lng, lat: e.lngLat.lat });
    };
    map.once('click', handler);
    return () => {
      map.off('click', handler);
      map.getCanvas().style.cursor = '';
    };
  }, [drawMode, mapLoaded]);

  // Handle draw mode: polygon with mapbox-gl-draw
  useEffect(() => {
    if (!mapRef.current || !mapLoaded) {
      return;
    }
    const map = mapRef.current;

    // Clean up any existing draw control first
    if (drawRef.current) {
      try { map.removeControl(drawRef.current); } catch {}
      drawRef.current = null;
    }

    if (drawMode !== 'polygon') return;

    let cancelled = false;
    // Track map event listeners for cleanup (mapbox-gl-draw v1.x emits on map, NOT draw instance)
    const offFns: Array<() => void> = [];

    import('@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css').catch(() => {});
    import('@mapbox/mapbox-gl-draw').then((MapboxDraw) => {
      if (cancelled || !mapRef.current) return;

      const Draw = MapboxDraw.default || MapboxDraw;
      const draw = new Draw({
        displayControlsDefault: false,
        defaultMode: 'draw_polygon',
        styles: [
          { id: 'gl-draw-polygon-fill', type: 'fill', filter: ['all', ['==', '$type', 'Polygon']], paint: { 'fill-color': '#42A5F5', 'fill-opacity': 0.2 } },
          { id: 'gl-draw-polygon-stroke', type: 'line', filter: ['all', ['==', '$type', 'Polygon']], paint: { 'line-color': '#42A5F5', 'line-width': 2 } },
          { id: 'gl-draw-line', type: 'line', filter: ['all', ['==', '$type', 'LineString']], paint: { 'line-color': '#42A5F5', 'line-width': 2, 'line-dasharray': [2, 2] } },
          { id: 'gl-draw-point', type: 'circle', filter: ['all', ['==', '$type', 'Point']], paint: { 'circle-radius': 5, 'circle-color': '#42A5F5' } },
        ],
      });
      map.addControl(draw);
      drawRef.current = draw;

      // Track vertex count during polygon drawing
      const updateVertexCount = () => {
        const allFeatures = draw.getAll().features;
        if (allFeatures.length > 0 && allFeatures[0].geometry) {
          const coords = allFeatures[0].geometry.coordinates[0];
          setPolygonVertexCount(coords ? coords.length - 1 : 0);
        }
      };

      // Mapbox GL Draw v1.x emits events on the MAP object, not the draw instance
      map.on('draw.update', updateVertexCount);
      offFns.push(() => map.off('draw.update', updateVertexCount));

      const onDrawCreate = (e: any) => {
        updateVertexCount();
        const coords = e.features[0]?.geometry?.coordinates?.[0] as [number, number][] | undefined;
        if (coords && coords.length >= 4) {
          // Remove closing point (mapbox-gl-draw auto-closes)
          onPolygonDrawnRef.current?.(coords.slice(0, -1));
        }
        // Clean up draw after polygon is created
        setTimeout(() => {
          if (drawRef.current && mapRef.current) {
            try { mapRef.current.removeControl(drawRef.current); } catch {}
            drawRef.current = null;
          }
        }, 100);
      };
      map.on('draw.create', onDrawCreate);
      offFns.push(() => map.off('draw.create', onDrawCreate));
    });

    return () => {
      cancelled = true;
      setPolygonVertexCount(0);
      offFns.forEach(fn => fn());
      if (drawRef.current && mapRef.current) {
        try { mapRef.current.removeControl(drawRef.current); } catch {}
        drawRef.current = null;
      }
    };
  }, [drawMode, mapLoaded]);

  const handlePolygonDone = useCallback(() => {
    if (!drawRef.current || !mapRef.current) return;
    const draw = drawRef.current;
    const map = mapRef.current;

    // Get current feature before mode change
    const features = draw.getAll().features;
    const coords = features[0]?.geometry?.coordinates?.[0] as [number, number][] | undefined;

    // Switch to simple_select to finalize the polygon and trigger draw.create
    draw.changeMode('simple_select');

    // If draw.create fires, the existing handler processes coordinates.
    // As defense-in-depth, if draw.create does not fire (edge case), handle here:
    if (coords && coords.length >= 4) {
      onPolygonDrawnRef.current?.(coords.slice(0, -1));
    }

    // Clean up draw control
    try { map.removeControl(draw); } catch {}
    drawRef.current = null;
    setPolygonVertexCount(0);
  }, []);

  if (mapError) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', bgcolor: 'background.paper', borderRadius: 2, p: 4 }}>
        <Typography color="text.secondary" textAlign="center">{mapError}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ position: 'relative', height: '100%', borderRadius: 2, overflow: 'hidden' }}>
      <div ref={mapContainer} style={{ width: '100%', height: '100%' }} />
      {(loading || !mapLoaded) && (
        <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
          <CircularProgress />
        </Box>
      )}
      {drawMode !== 'none' && (
        <Box sx={{
          position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
          display: 'flex', alignItems: 'center', gap: 1,
          bgcolor: 'rgba(0,0,0,0.75)', color: '#fff', px: 2, py: 1, borderRadius: 2,
          backdropFilter: 'blur(4px)', zIndex: 5,
        }}>
          <Chip
            label={drawMode === 'circle' ? 'Click to set center' : 'Draw polygon on map'}
            color="primary"
            size="small"
          />
          <Button size="small" variant="outlined" color="inherit" startIcon={<CloseIcon />} onClick={onCancelDraw} sx={{ minWidth: 0, fontSize: '0.75rem' }}>
            Cancel
          </Button>
          {drawMode === 'polygon' && polygonVertexCount >= 3 && (
            <Button size="small" variant="contained" color="success" onClick={handlePolygonDone} sx={{ minWidth: 0, fontSize: '0.75rem' }}>
              Done
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}
