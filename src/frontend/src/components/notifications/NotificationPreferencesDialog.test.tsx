import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { NotificationPreferencesDialog } from './NotificationPreferencesDialog';

// Mock the hook
const mockUpdatePreference = jest.fn();
let mockHookState: any = {
  preferences: {
    geofenceAlert: true,
    deviceOffline: true,
    securityAlert: true,
    masterDisabled: false,
  },
  loading: false,
  saving: false,
  error: null,
  updatePreference: mockUpdatePreference,
  refetch: jest.fn(),
};

jest.mock('@/lib/hooks/useNotificationPreferences', () => ({
  useNotificationPreferences: () => mockHookState,
}));

// Mock ResponsiveDialog to render its children
jest.mock('@/components/layout/ResponsiveDialog', () => ({
  ResponsiveDialog: ({ children, open, onClose, ...props }: any) => {
    if (!open) return null;
    return (
      <div data-testid="responsive-dialog" data-maxwidth={props.maxWidth} data-fullwidth={String(props.fullWidth ?? '')}>
        <button data-testid="mock-close" onClick={onClose}>Close</button>
        {children}
      </div>
    );
  },
}));

describe('NotificationPreferencesDialog', () => {
  const onClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    // Mock Notification API for jsdom (not present by default)
    (global as any).Notification = {
      permission: 'default',
    };
    mockHookState = {
      preferences: {
        geofenceAlert: true,
        deviceOffline: true,
        securityAlert: true,
        masterDisabled: false,
      },
      loading: false,
      saving: false,
      error: null,
      updatePreference: mockUpdatePreference,
      refetch: jest.fn(),
    };
  });

  afterEach(() => {
    (global as any).Notification.permission = 'default';
  });

  it('renders nothing when closed', () => {
    render(<NotificationPreferencesDialog open={false} onClose={onClose} />);
    expect(screen.queryByTestId('responsive-dialog')).not.toBeInTheDocument();
  });

  it('shows loading spinner when loading', () => {
    mockHookState.loading = true;
    render(<NotificationPreferencesDialog open={true} onClose={onClose} />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('renders all 4 toggle switches when loaded', () => {
    render(<NotificationPreferencesDialog open={true} onClose={onClose} />);

    expect(screen.getByText('Pause All Notifications')).toBeInTheDocument();
    expect(screen.getByText('Geofence Alerts')).toBeInTheDocument();
    expect(screen.getByText('Device Offline Alerts')).toBeInTheDocument();
    expect(screen.getByText('Security Alerts')).toBeInTheDocument();
  });

  it('shows error Alert when error state is set', () => {
    mockHookState.error = 'Something went wrong';
    render(<NotificationPreferencesDialog open={true} onClose={onClose} />);

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });

  it('shows permission denied warning when browser permission is denied (NP-07)', () => {
    (global as any).Notification.permission = 'denied';

    render(<NotificationPreferencesDialog open={true} onClose={onClose} />);

    expect(screen.getByText(/notifications are blocked/i)).toBeInTheDocument();
    expect(screen.getByText('Learn how to enable')).toBeInTheDocument();
  });

  it('disables all toggles when permission is denied (NP-07)', () => {
    (global as any).Notification.permission = 'denied';

    render(<NotificationPreferencesDialog open={true} onClose={onClose} />);

    // All switches should be disabled
    const switches = screen.getAllByRole('checkbox');
    switches.forEach((sw) => {
      expect(sw).toBeDisabled();
    });
  });

  it('disables toggles while saving', () => {
    mockHookState.saving = true;

    render(<NotificationPreferencesDialog open={true} onClose={onClose} />);

    const switches = screen.getAllByRole('checkbox');
    switches.forEach((sw) => {
      expect(sw).toBeDisabled();
    });
  });

  it('calls onClose when Done button is clicked', () => {
    render(<NotificationPreferencesDialog open={true} onClose={onClose} />);

    fireEvent.click(screen.getByText('Done'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
