import { renderHook, act, waitFor } from '@testing-library/react';
import { useGeofenceAlerts, GeofenceAlertInterface } from './useGeofenceAlerts';

// --- MOCKS ---

// Mock the api module
jest.mock('../api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));
const api = require('../api').default;

type MockSocket = {
  connected: boolean;
  on: jest.Mock;
  off: jest.Mock;
  emit: jest.Mock;
  io: { on: jest.Mock; off: jest.Mock };
};

let mockSocket: MockSocket;

jest.mock('../socket', () => ({
  connectSocket: () => mockSocket,
  getSocket: () => mockSocket,
}));

// --- HELPERS ---

const makeAlert = (
  overrides: Partial<GeofenceAlertInterface> & { traccarEventId: number },
): GeofenceAlertInterface => ({
  _id: `id-${overrides.traccarEventId}`,
  type: 'geofenceEnter',
  deviceName: 'Device A',
  traccarDeviceId: 100,
  geofenceName: 'Zone 1',
  traccarGeofenceId: 10,
  latitude: 13.7,
  longitude: 100.5,
  speed: 20,
  eventTime: new Date().toISOString(),
  notified: false,
  ...overrides,
});

function triggerEvent(eventName: string, payload: any) {
  const handler = mockSocket.on.mock.calls.find(
    ([name]: [string]) => name === eventName,
  )?.[1];
  if (handler) handler(payload);
}

function triggerReconnect() {
  const handler = mockSocket.io.on.mock.calls.find(
    ([name]: [string]) => name === 'reconnect',
  )?.[1];
  if (handler) handler();
}

// --- TESTS ---

describe('useGeofenceAlerts', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockSocket = {
      connected: false,
      on: jest.fn(),
      off: jest.fn(),
      emit: jest.fn(),
      io: { on: jest.fn(), off: jest.fn() },
    };
    api.get.mockResolvedValue({ data: { success: true, data: [] } });
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  it('subscribes to geofence:alert and joins alerts room', () => {
    renderHook(() => useGeofenceAlerts());

    expect(mockSocket.on).toHaveBeenCalledWith('geofence:alert', expect.any(Function));
    expect(mockSocket.io.on).toHaveBeenCalledWith('reconnect', expect.any(Function));
    // Should NOT have emitted join yet (socket not connected)
    expect(mockSocket.emit).not.toHaveBeenCalledWith('join', 'alerts');

    // When socket IS connected initially
    mockSocket = { ...mockSocket, connected: true };
    renderHook(() => useGeofenceAlerts());
    expect(mockSocket.emit).toHaveBeenCalledWith('join', 'alerts');
  });

  it('prepends new alerts to the list', () => {
    const { result } = renderHook(() => useGeofenceAlerts());

    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 1, deviceName: 'Device A' }));
    });
    expect(result.current.alerts).toHaveLength(1);
    expect(result.current.alerts[0].traccarEventId).toBe(1);

    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 2, deviceName: 'Device B' }));
    });
    expect(result.current.alerts).toHaveLength(2);
    expect(result.current.alerts[0].traccarEventId).toBe(2); // newest first
    expect(result.current.alerts[1].traccarEventId).toBe(1);
  });

  it('cooldown suppresses latestToast for same device+geofence+type within 60s', () => {
    const { result } = renderHook(() => useGeofenceAlerts());

    // First event: toast should appear
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 1 }));
    });
    expect(result.current.latestToast).not.toBeNull();
    expect(result.current.latestToast?.traccarEventId).toBe(1);

    act(() => { result.current.dismissToast(); });
    expect(result.current.latestToast).toBeNull();

    // Second event (same device, same geofence, same type) within 60s: toast suppressed
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 2 }));
    });
    expect(result.current.latestToast).toBeNull();

    // But the alerts list still has both entries
    expect(result.current.alerts).toHaveLength(2);
  });

  it('cooldown expires after 60s and allows toast again', () => {
    const { result } = renderHook(() => useGeofenceAlerts());

    // First event
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 1 }));
    });
    expect(result.current.latestToast).not.toBeNull();
    act(() => { result.current.dismissToast(); });

    // Advance past cooldown
    act(() => { jest.advanceTimersByTime(61_000); });

    // Second event after cooldown expired: toast appears
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 2 }));
    });
    expect(result.current.latestToast).not.toBeNull();
    expect(result.current.latestToast?.traccarEventId).toBe(2);
  });

  it('different event types or devices bypass cooldown', () => {
    const { result } = renderHook(() => useGeofenceAlerts());

    // Enter event
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 1, type: 'geofenceEnter' }));
    });
    expect(result.current.latestToast).not.toBeNull();
    act(() => { result.current.dismissToast(); });

    // Exit event (different type) — should NOT be suppressed
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 2, type: 'geofenceExit' }));
    });
    expect(result.current.latestToast).not.toBeNull(); // not suppressed
    expect(result.current.latestToast?.type).toBe('geofenceExit');
  });

  it('fires reconnect catch-up and merges missed alerts', async () => {
    const initialEventTime = '2026-05-25T10:00:00.000Z';
    const missedAlert = makeAlert({ traccarEventId: 3, eventTime: '2026-05-25T10:01:00.000Z' });

    api.get.mockResolvedValue({
      data: { success: true, data: [missedAlert] },
    });

    const { result } = renderHook(() => useGeofenceAlerts());

    // Receive an initial event
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 1, eventTime: initialEventTime }));
    });
    expect(result.current.alerts).toHaveLength(1);

    // Simulate reconnect
    await act(async () => {
      triggerReconnect();
      // Wait for API call and state update
      await Promise.resolve();
    });

    // Should have called API with since=initialEventTime
    expect(api.get).toHaveBeenCalledWith('/geofences/alerts', expect.objectContaining({
      params: expect.objectContaining({ since: initialEventTime }),
    }));

    // Missed alert should be merged (prepended since it's newer)
    expect(result.current.alerts).toHaveLength(2);
    expect(result.current.alerts[0].traccarEventId).toBe(3);
    expect(result.current.alerts[1].traccarEventId).toBe(1);
  });

  it('deduplicates by traccarEventId during reconnect catch-up', async () => {
    api.get.mockResolvedValue({
      data: { success: true, data: [
        makeAlert({ traccarEventId: 2, eventTime: '2026-05-25T10:02:00.000Z' }),
        makeAlert({ traccarEventId: 1, eventTime: '2026-05-25T10:01:00.000Z' }), // already known
      ]},
    });

    const { result } = renderHook(() => useGeofenceAlerts());

    // Receive event that will also be in the catch-up response
    act(() => {
      triggerEvent('geofence:alert', makeAlert({ traccarEventId: 1, eventTime: '2026-05-25T10:01:00.000Z' }));
    });
    expect(result.current.alerts).toHaveLength(1);

    // Simulate reconnect
    await act(async () => {
      triggerReconnect();
      await Promise.resolve();
    });

    // Only the truly new alert (traccarEventId: 2) should be added
    expect(result.current.alerts).toHaveLength(2);
  });

  it('malformed events are dropped', () => {
    const { result } = renderHook(() => useGeofenceAlerts());

    // Missing required field (no deviceName)
    act(() => {
      triggerEvent('geofence:alert', { _id: 'bad', traccarEventId: 99, type: 'geofenceEnter' });
    });
    expect(result.current.alerts).toHaveLength(0);

    // Null payload
    act(() => {
      triggerEvent('geofence:alert', null);
    });
    expect(result.current.alerts).toHaveLength(0);
  });

  it('cleans up on unmount — leaves room and removes listeners', () => {
    const { unmount } = renderHook(() => useGeofenceAlerts());

    unmount();

    expect(mockSocket.off).toHaveBeenCalledWith('geofence:alert', expect.any(Function));
    expect(mockSocket.emit).toHaveBeenCalledWith('leave', 'alerts');
    expect(mockSocket.io.off).toHaveBeenCalledWith('reconnect', expect.any(Function));
  });
});
