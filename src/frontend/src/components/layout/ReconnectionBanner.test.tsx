import { render, act } from '@testing-library/react';
import { ReconnectionBanner } from './ReconnectionBanner';

const mockUseSocketStatus = jest.fn();

jest.mock('@/lib/hooks/useSocketStatus', () => ({
  useSocketStatus: () => mockUseSocketStatus(),
}));

describe('ReconnectionBanner', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockUseSocketStatus.mockReturnValue({
      isConnected: false,
      isReconnecting: false,
      reconnectAttempt: 0,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders null when not reconnecting', () => {
    const { container } = render(<ReconnectionBanner />);
    expect(container.firstChild).toBeNull();
  });

  it('does not show banner before 3 second delay', () => {
    mockUseSocketStatus.mockReturnValue({
      isConnected: false,
      isReconnecting: true,
      reconnectAttempt: 1,
    });
    const { container } = render(<ReconnectionBanner />);

    act(() => {
      jest.advanceTimersByTime(2_999);
    });

    expect(container.firstChild).toBeNull();
  });

  it('shows banner after 3 seconds of reconnecting', () => {
    mockUseSocketStatus.mockReturnValue({
      isConnected: false,
      isReconnecting: true,
      reconnectAttempt: 2,
    });
    const { container } = render(<ReconnectionBanner />);

    act(() => {
      jest.advanceTimersByTime(3_000);
    });

    expect(container.firstChild).not.toBeNull();
    expect(container.textContent).toContain('Reconnecting');
    expect(container.textContent).toContain('attempt 2');
  });

  it('hides banner when reconnection succeeds', () => {
    mockUseSocketStatus.mockReturnValue({
      isConnected: false,
      isReconnecting: true,
      reconnectAttempt: 1,
    });
    const { container, rerender } = render(<ReconnectionBanner />);

    act(() => {
      jest.advanceTimersByTime(3_000);
    });
    expect(container.firstChild).not.toBeNull();

    mockUseSocketStatus.mockReturnValue({
      isConnected: true,
      isReconnecting: false,
      reconnectAttempt: 0,
    });
    rerender(<ReconnectionBanner />);

    expect(container.firstChild).toBeNull();
  });
});
