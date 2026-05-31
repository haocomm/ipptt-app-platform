import { renderHook, act, waitFor } from '@testing-library/react';
import { useTelegramSettings } from './useTelegramSettings';

// Mock the api module
jest.mock('../api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    put: jest.fn(),
    post: jest.fn(),
  },
}));

const api = require('../api').default;

const MOCK_CONFIG = {
  configured: true,
  lastFour: '...aBcD',
  isEnabled: true,
  hasChatId: true,
};

const MOCK_UPDATED_CONFIG = {
  configured: true,
  lastFour: '...XyZ9',
  isEnabled: true,
  hasChatId: true,
};

describe('useTelegramSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default: fetch resolves with config
    api.get.mockResolvedValue({
      data: { success: true, data: MOCK_CONFIG },
    });
  });

  it('loads config on mount', async () => {
    const { result } = renderHook(() => useTelegramSettings());

    // Initial loading state
    expect(result.current.loading).toBe(true);
    expect(result.current.config).toBeNull();

    // Wait for fetch to complete
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(api.get).toHaveBeenCalledWith('/settings/telegram');
    expect(result.current.config).toEqual(MOCK_CONFIG);
    expect(result.current.error).toBeNull();
  });

  it('load failure sets error', async () => {
    api.get.mockRejectedValue({
      response: { data: { error: { message: 'Network error' } } },
    });

    const { result } = renderHook(() => useTelegramSettings());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.config).toBeNull();
    expect(result.current.error).toBe('Network error');
  });

  it('save calls PUT and updates config from server response', async () => {
    api.put.mockResolvedValue({
      data: { success: true, data: MOCK_UPDATED_CONFIG, message: 'Settings saved' },
    });

    const { result } = renderHook(() => useTelegramSettings());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      const success = await result.current.save('newToken', 'newChatId', true);
      expect(success).toBe(true);
    });

    expect(api.put).toHaveBeenCalledWith('/settings/telegram', {
      botToken: 'newToken',
      chatId: 'newChatId',
      isEnabled: true,
    });
    expect(result.current.config).toEqual(MOCK_UPDATED_CONFIG);
    expect(result.current.success).toBe('Settings saved');
    expect(result.current.error).toBeNull();
  });

  it('save failure sets error, config unchanged', async () => {
    api.put.mockRejectedValue({
      response: { data: { error: { message: 'Save failed' } } },
    });

    const { result } = renderHook(() => useTelegramSettings());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Store config before failed save
    const configBeforeSave = result.current.config;

    await act(async () => {
      const success = await result.current.save('badToken', 'badChatId', true);
      expect(success).toBe(false);
    });

    // Config should NOT have changed (non-optimistic)
    expect(result.current.config).toEqual(configBeforeSave);
    expect(result.current.error).toBe('Save failed');
  });

  it('save shows saving state', async () => {
    let resolvePut: (value: any) => void;
    const putPromise = new Promise((resolve) => {
      resolvePut = resolve;
    });
    api.put.mockReturnValue(putPromise);

    const { result } = renderHook(() => useTelegramSettings());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Start save
    let savePromise: Promise<boolean>;
    act(() => {
      savePromise = result.current.save('token', 'chatId', true);
    });

    // Should be in saving state while API call is pending
    expect(result.current.saving).toBe(true);

    // Resolve the API call
    await act(async () => {
      resolvePut({
        data: { success: true, data: MOCK_UPDATED_CONFIG, message: 'Settings saved' },
      });
      await savePromise!;
    });

    // Saving state should be false after completion
    expect(result.current.saving).toBe(false);
  });

  it('test connection calls POST and returns success', async () => {
    api.post.mockResolvedValue({
      data: { success: true, data: { message: 'Test message sent successfully. Check your Telegram.' } },
    });

    const { result } = renderHook(() => useTelegramSettings());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let testResult: { success: boolean; error?: string };
    await act(async () => {
      testResult = await result.current.testConnection('testToken', 'testChatId');
    });

    expect(api.post).toHaveBeenCalledWith('/settings/telegram/test', {
      botToken: 'testToken',
      chatId: 'testChatId',
    });
    expect(testResult!).toEqual({ success: true });
    expect(result.current.testing).toBe(false);
  });

  it('test connection returns error from catch', async () => {
    const errorMessage = 'Test failed: Invalid token';
    api.post.mockRejectedValue({
      response: { data: { error: { message: errorMessage } } },
    });

    const { result } = renderHook(() => useTelegramSettings());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let testResult: { success: boolean; error?: string };
    await act(async () => {
      testResult = await result.current.testConnection('badToken', 'badChatId');
    });

    expect(testResult!).toEqual({ success: false, error: errorMessage });
    expect(result.current.error).toBe(errorMessage);
    expect(result.current.testing).toBe(false);
  });

  it('refresh re-loads config', async () => {
    const { result } = renderHook(() => useTelegramSettings());

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Change mock response for refresh
    api.get.mockResolvedValue({
      data: { success: true, data: MOCK_UPDATED_CONFIG },
    });

    await act(async () => {
      await result.current.refresh();
    });

    expect(api.get).toHaveBeenCalledTimes(2);
    expect(result.current.config).toEqual(MOCK_UPDATED_CONFIG);
  });

  it('wasConfigured is true when GET returns configured=true', async () => {
    api.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          configured: true,
          lastFour: '...aBcD',
          isEnabled: true,
          hasChatId: true,
        },
      },
    });

    const { result } = renderHook(() => useTelegramSettings());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.wasConfigured).toBe(true);
  });

  it('wasConfigured is false when GET returns configured=false', async () => {
    api.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          configured: false,
          lastFour: null,
          isEnabled: true,
          hasChatId: false,
        },
      },
    });

    const { result } = renderHook(() => useTelegramSettings());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.wasConfigured).toBe(false);
  });
});
