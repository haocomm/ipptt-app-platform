import { renderHook } from '@testing-library/react';
import { useSocketStatus } from './useSocketStatus';

let mockSocket: {
  connected: boolean;
  on: jest.Mock;
  off: jest.Mock;
  io: { on: jest.Mock; off: jest.Mock };
};

jest.mock('../socket', () => ({
  getSocket: () => mockSocket,
}));

describe('useSocketStatus', () => {
  beforeEach(() => {
    mockSocket = {
      connected: false,
      on: jest.fn(),
      off: jest.fn(),
      io: { on: jest.fn(), off: jest.fn() },
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('registers connect and disconnect listeners', () => {
    renderHook(() => useSocketStatus());
    expect(mockSocket.on).toHaveBeenCalledWith('connect', expect.any(Function));
    expect(mockSocket.on).toHaveBeenCalledWith('disconnect', expect.any(Function));
    expect(mockSocket.io.on).toHaveBeenCalledWith('reconnect_attempt', expect.any(Function));
    expect(mockSocket.io.on).toHaveBeenCalledWith('reconnect', expect.any(Function));
    expect(mockSocket.io.on).toHaveBeenCalledWith('reconnect_failed', expect.any(Function));
  });

  it('cleans up listeners on unmount', () => {
    const { unmount } = renderHook(() => useSocketStatus());
    unmount();
    expect(mockSocket.off).toHaveBeenCalledWith('connect', expect.any(Function));
    expect(mockSocket.off).toHaveBeenCalledWith('disconnect', expect.any(Function));
    expect(mockSocket.io.off).toHaveBeenCalledWith('reconnect_attempt', expect.any(Function));
    expect(mockSocket.io.off).toHaveBeenCalledWith('reconnect', expect.any(Function));
    expect(mockSocket.io.off).toHaveBeenCalledWith('reconnect_failed', expect.any(Function));
  });

  it('sets isConnected when socket is already connected at mount', () => {
    mockSocket.connected = true;
    const { result } = renderHook(() => useSocketStatus());
    expect(result.current.isConnected).toBe(true);
  });
});
