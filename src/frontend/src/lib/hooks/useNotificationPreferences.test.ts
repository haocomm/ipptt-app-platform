import { renderHook, act, waitFor } from '@testing-library/react';
import { useNotificationPreferences } from './useNotificationPreferences';

// Mock the api module
jest.mock('../api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    put: jest.fn(),
  },
}));

const api = require('../api').default;

const MOCK_PREFERENCES = {
  geofenceAlert: true,
  deviceOffline: true,
  securityAlert: true,
  masterDisabled: false,
};

const MOCK_UPDATED_PREFERENCES = {
  geofenceAlert: true,
  deviceOffline: false,
  securityAlert: true,
  masterDisabled: false,
};

describe('useNotificationPreferences', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default: fetch resolves with preferences
    api.get.mockResolvedValue({
      data: { success: true, data: MOCK_PREFERENCES },
    });
  });

  it('loads preferences on mount and sets state', async () => {
    const { result } = renderHook(() => useNotificationPreferences());

    // Initial loading state
    expect(result.current.loading).toBe(true);

    // Wait for fetch to complete
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(api.get).toHaveBeenCalledWith('/notifications/preferences');
    expect(result.current.preferences).toEqual(MOCK_PREFERENCES);
    expect(result.current.error).toBeNull();
  });

  it('updatePreference calls PUT API and updates from server response', async () => {
    api.put.mockResolvedValue({
      data: { success: true, data: MOCK_UPDATED_PREFERENCES },
    });

    const { result } = renderHook(() => useNotificationPreferences());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.updatePreference('deviceOffline', false);
    });

    expect(api.put).toHaveBeenCalledWith('/notifications/preferences', {
      deviceOffline: false,
    });
    // Preferences updated from server response
    expect(result.current.preferences).toEqual(MOCK_UPDATED_PREFERENCES);
    expect(result.current.error).toBeNull();
  });

  it('updatePreference shows saving state during API call', async () => {
    // Create a promise that we can control
    let resolvePut: (value: any) => void;
    const putPromise = new Promise((resolve) => {
      resolvePut = resolve;
    });
    api.put.mockReturnValue(putPromise);

    const { result } = renderHook(() => useNotificationPreferences());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Start update
    let updatePromise: Promise<void>;
    act(() => {
      updatePromise = result.current.updatePreference('deviceOffline', false);
    });

    // Should be in saving state while API call is pending
    expect(result.current.saving).toBe(true);

    // Resolve the API call
    await act(async () => {
      resolvePut({
        data: { success: true, data: MOCK_UPDATED_PREFERENCES },
      });
      await updatePromise!;
    });

    // Saving state should be false after completion
    expect(result.current.saving).toBe(false);
  });

  it('updatePreference on error does NOT revert local preferences', async () => {
    const errorMessage = 'Failed to update preference';
    api.put.mockRejectedValue({
      response: { data: { error: { message: errorMessage } } },
    });

    const { result } = renderHook(() => useNotificationPreferences());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Store initial preferences before update attempt
    const initialPreferences = { ...result.current.preferences };

    await act(async () => {
      await result.current.updatePreference('deviceOffline', false);
    });

    // Preferences should NOT have changed (no revert)
    expect(result.current.preferences).toEqual(initialPreferences);
    // Error should be set
    expect(result.current.error).toBe(errorMessage);
  });

  it('updatePreference on error sets saving to false', async () => {
    api.put.mockRejectedValue(new Error('Network error'));

    const { result } = renderHook(() => useNotificationPreferences());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.updatePreference('deviceOffline', false);
    });

    // Saving state should be false even after error
    expect(result.current.saving).toBe(false);
    // Error should be set with fallback message
    expect(result.current.error).toBeTruthy();
  });

  it('refetch reloads preferences from server', async () => {
    const { result } = renderHook(() => useNotificationPreferences());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Change mock response for refetch
    api.get.mockResolvedValue({
      data: { success: true, data: MOCK_UPDATED_PREFERENCES },
    });

    await act(async () => {
      await result.current.refetch();
    });

    expect(api.get).toHaveBeenCalledTimes(2);
    expect(result.current.preferences).toEqual(MOCK_UPDATED_PREFERENCES);
  });
});
