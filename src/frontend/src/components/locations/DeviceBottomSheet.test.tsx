import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { DeviceBottomSheet } from './DeviceBottomSheet';
import { ThemeProvider, createTheme } from '@mui/material';

const theme = createTheme();

let mockIsMobile = true;

jest.mock('@/lib/hooks/useIsMobile', () => ({
  useIsMobile: () => mockIsMobile,
}));

const renderWithTheme = (ui: React.ReactElement) =>
  render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe('DeviceBottomSheet', () => {
  beforeEach(() => {
    mockIsMobile = true;
  });

  const defaultProps = {
    sheetState: 'collapsed' as const,
    onSheetStateChange: jest.fn(),
    tab: 0,
    onTabChange: jest.fn(),
    devices: [
      {
        deviceId: 'dev-1',
        traccarDeviceId: 1,
        deviceName: 'Device 1',
        lat: 13.0,
        lng: 100.0,
        speed: 50,
        course: 90,
        timestamp: '2026-01-01T00:00:00Z',
        status: 'online',
      },
    ],
    geofences: [],
    geofenceLoading: false,
    alerts: [],
    alertsLoading: false,
    selectedDeviceId: null,
    onDeviceClick: jest.fn(),
    onDrawCircle: jest.fn(),
    onDrawPolygon: jest.fn(),
    onDeleteGeofence: jest.fn(),
  };

  it('renders null on desktop', () => {
    mockIsMobile = false;
    const { container } = renderWithTheme(<DeviceBottomSheet {...defaultProps} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders collapsed peek bar on mobile with device count', () => {
    renderWithTheme(<DeviceBottomSheet {...defaultProps} />);
    expect(screen.getByText('1 devices')).toBeInTheDocument();
  });

  it('shows device count of 0 when devices array is empty', () => {
    renderWithTheme(
      <DeviceBottomSheet {...defaultProps} devices={[]} />
    );
    expect(screen.getByText('0 devices')).toBeInTheDocument();
  });

  it('calls onTabChange when a tab is clicked', () => {
    const onTabChange = jest.fn();
    renderWithTheme(
      <DeviceBottomSheet {...defaultProps} sheetState="expanded" onTabChange={onTabChange} />
    );
    const geofencesTab = screen.getByText('Geofences');
    fireEvent.click(geofencesTab);
    expect(onTabChange).toHaveBeenCalledWith(expect.anything(), 1);
  });

  it('shows device list in tab 0 with status indicator', () => {
    renderWithTheme(<DeviceBottomSheet {...defaultProps} sheetState="expanded" />);
    expect(screen.getByText('Device 1')).toBeInTheDocument();
    expect(screen.getByText('50.0 km/h')).toBeInTheDocument();
  });

  it('shows empty state when no devices in tab 0', () => {
    renderWithTheme(
      <DeviceBottomSheet {...defaultProps} sheetState="expanded" devices={[]} />
    );
    expect(screen.getByText('No devices found')).toBeInTheDocument();
  });

  it('shows empty state when no geofences in tab 1', () => {
    renderWithTheme(
      <DeviceBottomSheet {...defaultProps} sheetState="expanded" tab={1} />
    );
    expect(screen.getByText('No geofences yet')).toBeInTheDocument();
  });

  it('shows empty state when no alerts in tab 2', () => {
    renderWithTheme(
      <DeviceBottomSheet {...defaultProps} sheetState="expanded" tab={2} />
    );
    expect(screen.getByText('No alerts yet')).toBeInTheDocument();
  });

  it('renders drag handle element', () => {
    renderWithTheme(<DeviceBottomSheet {...defaultProps} />);
    const handles = document.body.querySelectorAll('.MuiBox-root');
    expect(handles.length).toBeGreaterThan(0);
  });
});
