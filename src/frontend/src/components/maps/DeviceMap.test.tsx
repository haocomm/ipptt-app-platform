import React from 'react';
import { render, act, screen, waitFor } from '@testing-library/react';

// Captured Map constructor options
let capturedMapOptions: Record<string, any> | null = null;
let capturedCanvasStyle: Record<string, any> = { style: { cursor: '' } };
let capturedContainerStyle: Record<string, any> = { style: { touchAction: '' } };
let capturedGestureHandlers: Record<string, { disable: jest.Mock; enable: jest.Mock }> | null = null;
let fireMapLoad = true;
let circlePreviewSourceCreated = false;
const previewSourceMock = { setData: jest.fn() };

// Track which layers have been added (for getLayer mock to return true for them)
const addedLayerIds = new Set<string>();

// Captured Map instance (set by FakeMap constructor)
let capturedMapInstance: any = null;

// Mapbox-gl-draw mock accessor.
// The jest.mock factory stores its mocks on globalThis (so the factory is
// self-contained and doesn't reference any module-level variable, avoiding
// SWC closure/hoisting issues). This Proxy provides test code with clean
// access to those mocks via the mockDraw.on/changeMode/getAll/instance API.
function getDrawMocks(): Record<string, any> {
  return (globalThis as any).__drawMocks ?? {};
}
const mockDraw = new Proxy({} as Record<string, any>, {
  get(_, prop) { return getDrawMocks()[String(prop)]; },
  set(_, prop, value) { getDrawMocks()[String(prop)] = value; return true; },
});

// Create a fake Map constructor that captures options
const FakeMap = jest.fn().mockImplementation((options: any) => {
  capturedMapOptions = options;
  capturedCanvasStyle = { style: { cursor: '' } };
  capturedContainerStyle = { style: { touchAction: '' } };
  circlePreviewSourceCreated = false;
  addedLayerIds.clear();
  const gestureHandlers = {
    dragPan: { disable: jest.fn(), enable: jest.fn() },
    dragRotate: { disable: jest.fn(), enable: jest.fn() },
    scrollZoom: { disable: jest.fn(), enable: jest.fn() },
    boxZoom: { disable: jest.fn(), enable: jest.fn() },
    doubleClickZoom: { disable: jest.fn(), enable: jest.fn() },
    touchZoomRotate: { disable: jest.fn(), enable: jest.fn() },
    keyboard: { disable: jest.fn(), enable: jest.fn() },
  };
  capturedGestureHandlers = gestureHandlers;
  const instance = {
    ...gestureHandlers,
    addControl: jest.fn(),
    removeControl: jest.fn(),
    on: jest.fn((event: string, cb: () => void) => {
      if (event === 'load' && fireMapLoad) {
        // Simulate immediate load for testing (synchronous to avoid async timing issues)
        cb();
      }
    }),
    remove: jest.fn(),
    addSource: jest.fn((id: string) => {
      if (id === 'circle-preview-source') {
        circlePreviewSourceCreated = true;
      }
    }),
    getSource: jest.fn((id: string) => {
      if (id === 'circle-preview-source' && circlePreviewSourceCreated) {
        return previewSourceMock;
      }
      return null;
    }),
    addLayer: jest.fn((layer: any) => {
      if (layer && layer.id) {
        addedLayerIds.add(layer.id);
      }
    }),
    removeLayer: jest.fn((id: string) => {
      addedLayerIds.delete(id);
    }),
    removeSource: jest.fn((id: string) => {
      if (id === 'circle-preview-source') {
        circlePreviewSourceCreated = false;
      }
    }),
    getLayer: jest.fn((id: string) => addedLayerIds.has(id)),
    getCanvas: jest.fn(() => capturedCanvasStyle),
    once: jest.fn(),
    off: jest.fn(),
    flyTo: jest.fn(),
    fitBounds: jest.fn(),
    getContainer: jest.fn(() => capturedContainerStyle),
  };
  capturedMapInstance = instance;
  return instance;
});

// Mock useIsMobile
const mockUseIsMobile = jest.fn();

jest.mock('@/lib/hooks/useIsMobile', () => ({
  useIsMobile: () => mockUseIsMobile(),
}));

// Mock mapbox-gl module (both static and dynamic import resolve to this)
jest.mock('mapbox-gl', () => ({
  __esModule: true,
  default: {
    Map: FakeMap,
    NavigationControl: jest.fn(),
    Marker: jest.fn(() => ({
      setLngLat: jest.fn().mockReturnThis(),
      setPopup: jest.fn().mockReturnThis(),
      addTo: jest.fn().mockReturnThis(),
      remove: jest.fn(),
      togglePopup: jest.fn(),
    })),
    Popup: jest.fn(() => ({ setHTML: jest.fn() })),
    LngLatBounds: jest.fn(() => ({ extend: jest.fn() })),
  },
}));

// Mock mapbox-gl-draw with rich event and state control.
// Factory is completely self-contained (creates its own jest.fn() instances)
// and stores them on globalThis for test access. This avoids SWC closure
// issues when referencing module-level variables from a hoisted factory.
jest.mock('@mapbox/mapbox-gl-draw', () => {
  const dMocks = {
    on: jest.fn(),
    changeMode: jest.fn(),
    getAll: jest.fn(() => ({ features: [] })),
    instance: null as any,
  };
  (globalThis as any).__drawMocks = dMocks;
  const Draw = jest.fn().mockImplementation(() => {
    const instance = {
      on: dMocks.on,
      getAll: dMocks.getAll,
      changeMode: dMocks.changeMode,
    };
    dMocks.instance = instance;
    return instance;
  });
  return { __esModule: true, default: Draw };
});
jest.mock('@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw.css', () => {});

// Mock @turf/circle
jest.mock('@turf/circle', () => ({
  __esModule: true,
  default: jest.fn((center: number[], radius: number, opts: any) => ({
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [center[0], center[1]],
        [center[0] + 0.01, center[1]],
        [center[0], center[1] + 0.01],
        [center[0] - 0.01, center[1]],
        [center[0], center[1]],
      ]],
    },
    properties: {},
  })),
}));

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    prefetch: jest.fn(),
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));

import { DeviceMap } from './DeviceMap';

// Minimal DevicePosition for props
const mockPosition = {
  deviceId: 'dev-1',
  deviceName: 'Test Device',
  lat: 13.7563,
  lng: 100.5018,
  speed: 0,
  status: 'online',
  timestamp: new Date().toISOString(),
  traccarDeviceId: 1,
  course: 0,
};

describe('DeviceMap gesture configuration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedMapOptions = null;
    capturedGestureHandlers = null;
    capturedContainerStyle = { style: { touchAction: '' } };
    capturedCanvasStyle = { style: { cursor: '' } };
    circlePreviewSourceCreated = false;
    addedLayerIds.clear();
    fireMapLoad = true;
    // Default: mock env var
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = 'test-token';
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  });

  it('passes dragRotate: true to the Map constructor', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} />);
      // Wait for the dynamic import to resolve and Map to be constructed
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedMapOptions).not.toBeNull();
    expect(capturedMapOptions!.dragRotate).toBe(true);
  });

  it('passes touchZoomRotate: true to the Map constructor', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedMapOptions).not.toBeNull();
    expect(capturedMapOptions!.touchZoomRotate).toBe(true);
  });

  it('passes touchPitch: true to the Map constructor', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedMapOptions).not.toBeNull();
    expect(capturedMapOptions!.touchPitch).toBe(true);
  });

  it('passes cooperativeGestures: true when useIsMobile returns true', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedMapOptions).not.toBeNull();
    expect(capturedMapOptions!.cooperativeGestures).toBe(true);
  });

  it('passes cooperativeGestures: false when useIsMobile returns false', async () => {
    mockUseIsMobile.mockReturnValue(false);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedMapOptions).not.toBeNull();
    expect(capturedMapOptions!.cooperativeGestures).toBe(false);
  });

  it('does NOT set scrollZoom: false (desktop scroll-wheel zoom must still work)', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedMapOptions).not.toBeNull();
    expect(capturedMapOptions!.scrollZoom).not.toBe(false);
  });
});

describe('DeviceMap gesture management during draw', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedMapOptions = null;
    capturedGestureHandlers = null;
    capturedCanvasStyle = { style: { cursor: '' } };
    capturedContainerStyle = { style: { touchAction: '' } };
    circlePreviewSourceCreated = false;
    addedLayerIds.clear();
    fireMapLoad = true;
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = 'test-token';
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  });

  it('disables all 7 gesture handlers when drawMode is circle', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
      await new Promise((r) => setTimeout(r, 50));
    });
    const handlers = capturedGestureHandlers;
    expect(handlers).not.toBeNull();
    expect(handlers!.dragPan.disable).toHaveBeenCalled();
    expect(handlers!.dragRotate.disable).toHaveBeenCalled();
    expect(handlers!.scrollZoom.disable).toHaveBeenCalled();
    expect(handlers!.boxZoom.disable).toHaveBeenCalled();
    expect(handlers!.doubleClickZoom.disable).toHaveBeenCalled();
    expect(handlers!.touchZoomRotate.disable).toHaveBeenCalled();
    expect(handlers!.keyboard.disable).toHaveBeenCalled();
  });

  it('disables all 7 gesture handlers when drawMode is polygon', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="polygon" />);
      await new Promise((r) => setTimeout(r, 50));
    });
    const handlers = capturedGestureHandlers;
    expect(handlers).not.toBeNull();
    expect(handlers!.dragPan.disable).toHaveBeenCalled();
    expect(handlers!.dragRotate.disable).toHaveBeenCalled();
    expect(handlers!.scrollZoom.disable).toHaveBeenCalled();
    expect(handlers!.boxZoom.disable).toHaveBeenCalled();
    expect(handlers!.doubleClickZoom.disable).toHaveBeenCalled();
    expect(handlers!.touchZoomRotate.disable).toHaveBeenCalled();
    expect(handlers!.keyboard.disable).toHaveBeenCalled();
  });

  it('enables all 7 gesture handlers when drawMode returns to none', async () => {
    mockUseIsMobile.mockReturnValue(true);
    const { rerender } = render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    await act(async () => {
      rerender(<DeviceMap positions={[mockPosition]} loading={false} drawMode="none" />);
      await new Promise((r) => setTimeout(r, 50));
    });
    const handlers = capturedGestureHandlers;
    expect(handlers).not.toBeNull();
    expect(handlers!.dragPan.enable).toHaveBeenCalled();
    expect(handlers!.dragRotate.enable).toHaveBeenCalled();
    expect(handlers!.scrollZoom.enable).toHaveBeenCalled();
    expect(handlers!.boxZoom.enable).toHaveBeenCalled();
    expect(handlers!.doubleClickZoom.enable).toHaveBeenCalled();
    expect(handlers!.touchZoomRotate.enable).toHaveBeenCalled();
    expect(handlers!.keyboard.enable).toHaveBeenCalled();
  });

  it('sets touch-action to none on container during draw mode', async () => {
    mockUseIsMobile.mockReturnValue(true);

    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedContainerStyle.style.touchAction).toBe('none');
  });

  it('clears touch-action when draw mode ends', async () => {
    mockUseIsMobile.mockReturnValue(true);
    const { rerender } = render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    await act(async () => {
      rerender(<DeviceMap positions={[mockPosition]} loading={false} drawMode="none" />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(capturedContainerStyle.style.touchAction).toBe('');
  });

  it('does NOT call disable/enable when map is not loaded', async () => {
    mockUseIsMobile.mockReturnValue(true);
    fireMapLoad = false;
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
      await new Promise((r) => setTimeout(r, 50));
    });
    const handlers = capturedGestureHandlers;
    expect(handlers).not.toBeNull();
    expect(handlers!.dragPan.disable).not.toHaveBeenCalled();
    expect(handlers!.dragPan.enable).not.toHaveBeenCalled();
  });

  it('calls map.remove on unmount (gesture cleanup is no-op because map is already removed)', async () => {
    mockUseIsMobile.mockReturnValue(true);
    let unmount: () => void;
    await act(async () => {
      const result = render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
      unmount = result.unmount;
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(capturedMapInstance).not.toBeNull();
    const map = capturedMapInstance!;

    // During unmount, effects clean up in registration order.
    // Map init cleanup (runs first) removes the map and sets mapRef.current = null.
    // Gesture cleanup then runs but early-returns because mapRef.current is null.
    // This is correct behavior -- during unmount, the entire map is torn down,
    // so explicit handler re-enabling is unnecessary.
    // The handler re-enabling from gesture cleanup is only needed during
    // effect RE-RUNS (when drawMode changes), which is tested separately.

    await act(async () => {
      unmount!();
    });

    expect(map.remove).toHaveBeenCalled();
  });

  it('re-enables all handlers when drawMode changes from circle to polygon', async () => {
    mockUseIsMobile.mockReturnValue(true);
    let rerender: (ui: React.ReactElement) => void;
    await act(async () => {
      const result = render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
      rerender = result.rerender;
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(capturedMapInstance).not.toBeNull();

    // Clear the initial disable calls
    jest.clearAllMocks();

    await act(async () => {
      rerender!(<DeviceMap positions={[mockPosition]} loading={false} drawMode="polygon" />);
      await new Promise((r) => setTimeout(r, 50));
    });

    // On cleanup of previous drawMode -> enable all
    expect(capturedMapInstance!.dragPan.enable).toHaveBeenCalled();
    expect(capturedMapInstance!.dragRotate.enable).toHaveBeenCalled();
    expect(capturedMapInstance!.scrollZoom.enable).toHaveBeenCalled();
    expect(capturedMapInstance!.boxZoom.enable).toHaveBeenCalled();
    expect(capturedMapInstance!.doubleClickZoom.enable).toHaveBeenCalled();
    expect(capturedMapInstance!.touchZoomRotate.enable).toHaveBeenCalled();
    expect(capturedMapInstance!.keyboard.enable).toHaveBeenCalled();
  });
});

describe('DeviceMap circle preview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedMapOptions = null;
    capturedGestureHandlers = null;
    capturedCanvasStyle = { style: { cursor: '' } };
    capturedContainerStyle = { style: { touchAction: '' } };
    circlePreviewSourceCreated = false;
    addedLayerIds.clear();
    fireMapLoad = true;
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = 'test-token';
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  });

  it('adds circle preview layers when circlePreview is set', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(
        <DeviceMap
          positions={[mockPosition]}
          loading={false}
          circlePreview={{ lat: 13.7, lng: 100.5, radius: 500 }}
        />
      );
    });
    // The dynamic import of @turf/circle resolves as a microtask
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Get the map instance from the FakeMap constructor call
    const mapInstance = FakeMap.mock.results[0]?.value;
    expect(mapInstance).toBeDefined();

    // addSource should have been called with circle-preview-source
    expect(mapInstance.addSource).toHaveBeenCalledWith(
      'circle-preview-source',
      expect.objectContaining({ type: 'geojson' })
    );

    // All 4 circle preview layers should exist (addedLayerIds tracks them)
    expect(addedLayerIds.has('circle-preview-fill')).toBe(true);
    expect(addedLayerIds.has('circle-preview-line')).toBe(true);
    expect(addedLayerIds.has('circle-preview-center')).toBe(true);
    expect(addedLayerIds.has('circle-preview-label')).toBe(true);
  });

  it('removes circle preview layers when circlePreview becomes null', async () => {
    mockUseIsMobile.mockReturnValue(true);
    const { rerender } = render(
      <DeviceMap
        positions={[mockPosition]}
        loading={false}
        circlePreview={{ lat: 13.7, lng: 100.5, radius: 500 }}
      />
    );
    // Wait for import to resolve
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    await act(async () => {
      rerender(
        <DeviceMap
          positions={[mockPosition]}
          loading={false}
          circlePreview={null}
        />
      );
      await new Promise((r) => setTimeout(r, 50));
    });

    const mapInstance = FakeMap.mock.results[0]?.value;
    expect(mapInstance).toBeDefined();
    // removeLayer should have been called for the 4 layer IDs
    expect(mapInstance.removeLayer).toHaveBeenCalledWith('circle-preview-fill');
    expect(mapInstance.removeLayer).toHaveBeenCalledWith('circle-preview-line');
    expect(mapInstance.removeLayer).toHaveBeenCalledWith('circle-preview-center');
    expect(mapInstance.removeLayer).toHaveBeenCalledWith('circle-preview-label');
    // removeSource should have been called
    expect(mapInstance.removeSource).toHaveBeenCalledWith('circle-preview-source');
  });

  it('calls setData on existing source when circlePreview radius changes', async () => {
    mockUseIsMobile.mockReturnValue(true);
    const { rerender } = render(
      <DeviceMap
        positions={[mockPosition]}
        loading={false}
        circlePreview={{ lat: 13.7, lng: 100.5, radius: 500 }}
      />
    );
    // Wait for import to resolve and layers to be added
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    const mapInstance = FakeMap.mock.results[0]?.value;
    // All 4 circle preview layers should exist (addedLayerIds tracks them)
    expect(addedLayerIds.has('circle-preview-fill')).toBe(true);
    expect(addedLayerIds.has('circle-preview-line')).toBe(true);
    expect(addedLayerIds.has('circle-preview-center')).toBe(true);
    expect(addedLayerIds.has('circle-preview-label')).toBe(true);

    // Re-render with different radius
    await act(async () => {
      rerender(
        <DeviceMap
          positions={[mockPosition]}
          loading={false}
          circlePreview={{ lat: 13.7, lng: 100.5, radius: 1000 }}
        />
      );
      await new Promise((r) => setTimeout(r, 50));
    });

    // All 4 circle preview layers should still exist (no layer recreation)
    expect(addedLayerIds.has('circle-preview-fill')).toBe(true);
    expect(addedLayerIds.has('circle-preview-line')).toBe(true);
    expect(addedLayerIds.has('circle-preview-center')).toBe(true);
    expect(addedLayerIds.has('circle-preview-label')).toBe(true);

    // getSource should have been called for circle-preview-source
    const source = mapInstance.getSource('circle-preview-source');
    expect(source).not.toBeNull();
    expect(source.setData).toHaveBeenCalled();
  });
});

describe('DeviceMap Done button', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedMapOptions = null;
    capturedGestureHandlers = null;
    capturedCanvasStyle = { style: { cursor: '' } };
    capturedContainerStyle = { style: { touchAction: '' } };
    circlePreviewSourceCreated = false;
    addedLayerIds.clear();
    fireMapLoad = true;
    // Reset mockDraw instance (mock function usage already cleared by clearAllMocks)
    mockDraw.instance = null;
    // Ensure getAll returns a valid polygon by default (implementation persists through clearAllMocks)
    process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN = 'test-token';
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
  });

  it('does not render Done button in circle draw mode', async () => {
    mockUseIsMobile.mockReturnValue(true);
    await act(async () => {
      render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="circle" />);
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('renders Done button in polygon draw mode when vertex count >= 3', async () => {
    mockUseIsMobile.mockReturnValue(true);
    // Return a polygon with 4 coordinates (3 vertices + close point)
    mockDraw.getAll.mockReturnValue({
      features: [{
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[
          [100.5, 13.7], [100.51, 13.71], [100.52, 13.69], [100.5, 13.7]
        ]] },
      }],
    });

    render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="polygon" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Fire the draw.update callback to update polygonVertexCount (listens on map, not draw)
    const mapInstance = FakeMap.mock.results[0]?.value;
    const updateCall = mapInstance?.on?.mock?.calls?.find(([event]: [string]) => event === 'draw.update');
    if (updateCall) {
      await act(() => { (updateCall as [string, () => void])[1](); });
    }

    await waitFor(() => {
      expect(screen.getByText('Done')).toBeInTheDocument();
    });
  });

  it('hides Done button when vertex count < 3', async () => {
    mockUseIsMobile.mockReturnValue(true);
    // Return a line with only 2 coordinates (0 vertices)
    mockDraw.getAll.mockReturnValue({
      features: [{
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[
          [100.5, 13.7], [100.51, 13.71]
        ]] },
      }],
    });

    render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="polygon" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Fire the draw.update callback (listens on map, not draw)
    const mapInstance = FakeMap.mock.results[0]?.value;
    const updateCall = mapInstance?.on?.mock?.calls?.find(([event]: [string]) => event === 'draw.update');
    if (updateCall) {
      await act(() => { (updateCall as [string, () => void])[1](); });
    }

    // Done button should not be rendered
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('clicking Done button calls draw.changeMode and triggers polygon completion', async () => {
    mockUseIsMobile.mockReturnValue(true);
    mockDraw.getAll.mockReturnValue({
      features: [{
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[
          [100.5, 13.7], [100.51, 13.71], [100.52, 13.69], [100.5, 13.7]
        ]] },
      }],
    });

    render(<DeviceMap positions={[mockPosition]} loading={false} drawMode="polygon" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Fire draw.update to set vertex count >= 3 (listens on map, not draw)
    const mapInstance = FakeMap.mock.results[0]?.value;
    const updateCall = mapInstance?.on?.mock?.calls?.find(([event]: [string]) => event === 'draw.update');
    if (updateCall) {
      await act(() => { (updateCall as [string, () => void])[1](); });
    }

    // Wait for Done button to appear
    await waitFor(() => {
      expect(screen.getByText('Done')).toBeInTheDocument();
    });

    const doneButton = screen.getByText('Done');
    await act(async () => {
      doneButton.click();
    });

    expect(mockDraw.changeMode).toHaveBeenCalledWith('simple_select');

    // draw control should have been removed from map
    expect(mapInstance).toBeDefined();
    expect(mapInstance.removeControl).toHaveBeenCalledWith(mockDraw.instance);
  });

  it('double-click auto-close still works with Done button present', async () => {
    mockUseIsMobile.mockReturnValue(true);
    const onPolygonDrawn = jest.fn();

    // Return a complete polygon
    mockDraw.getAll.mockReturnValue({
      features: [{
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[
          [100.5, 13.7], [100.51, 13.71], [100.52, 13.69], [100.5, 13.7]
        ]] },
      }],
    });

    render(
      <DeviceMap
        positions={[mockPosition]}
        loading={false}
        drawMode="polygon"
        onPolygonDrawn={onPolygonDrawn}
      />
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    // Fire the draw.create callback (simulates double-click auto-close).
    // The component listens on map.on('draw.create', ...), not draw.on('draw.create', ...),
    // so we use the map instance's on mock.
    const mapInstance = FakeMap.mock.results[0]?.value;
    const createCall = mapInstance?.on?.mock?.calls?.find(([event]: [string]) => event === 'draw.create');
    if (createCall) {
      await act(() => {
        (createCall as [string, (e: any) => void])[1]({
          features: [{
            type: 'Feature',
            geometry: { type: 'Polygon', coordinates: [[
              [100.5, 13.7], [100.51, 13.71], [100.52, 13.69], [100.5, 13.7]
            ]] },
          }],
        });
      });
    }

    // Wait for the setTimeout in onDrawCreate (100ms) + buffer
    await new Promise((r) => setTimeout(r, 200));
    await waitFor(() => {
      expect(onPolygonDrawn).toHaveBeenCalled();
    });
  });
});
