import { render, screen, fireEvent } from '@testing-library/react';
import { DeviceAssignmentDialog } from './DeviceAssignmentDialog';
import type { DevicePosition } from '@/lib/hooks/useLocations';

jest.mock('@/components/layout/ResponsiveDialog', () => ({
  ResponsiveDialog: ({ children, open }: any) =>
    open ? <div data-testid="responsive-dialog">{children}</div> : null,
}));

const mockDevices: DevicePosition[] = [
  { deviceId: '1', traccarDeviceId: 101, deviceName: 'Device Alpha', lat: 13.7, lng: 100.5, speed: 0, course: 0, timestamp: '2024-01-01T00:00:00Z', status: 'online' },
  { deviceId: '2', traccarDeviceId: 102, deviceName: 'Device Beta', lat: 13.8, lng: 100.6, speed: 10, course: 90, timestamp: '2024-01-01T00:00:00Z', status: 'offline' },
  { deviceId: '3', traccarDeviceId: 103, deviceName: 'Device Gamma', lat: 13.9, lng: 100.7, speed: 20, course: 180, timestamp: '2024-01-01T00:00:00Z', status: 'online' },
];

describe('DeviceAssignmentDialog', () => {
  it('renders dialog with device list', () => {
    render(
      <DeviceAssignmentDialog
        open={true}
        onClose={jest.fn()}
        devices={mockDevices}
        selectedIds={[]}
        onConfirm={jest.fn()}
      />
    );

    expect(screen.getByText('Select Devices')).toBeInTheDocument();
    expect(screen.getByText('Device Alpha')).toBeInTheDocument();
    expect(screen.getByText('Device Beta')).toBeInTheDocument();
    expect(screen.getByText('Device Gamma')).toBeInTheDocument();
    expect(screen.getByText('0 of 3 selected')).toBeInTheDocument();
  });

  it('search filters devices by name', () => {
    render(
      <DeviceAssignmentDialog
        open={true}
        onClose={jest.fn()}
        devices={mockDevices}
        selectedIds={[]}
        onConfirm={jest.fn()}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search devices...');
    fireEvent.change(searchInput, { target: { value: 'Alpha' } });

    expect(screen.getByText('Device Alpha')).toBeInTheDocument();
    expect(screen.queryByText('Device Beta')).not.toBeInTheDocument();
    expect(screen.queryByText('Device Gamma')).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'XYZ' } });
    expect(screen.getByText('No devices match your search')).toBeInTheDocument();
  });

  it('toggles device selection on click', () => {
    render(
      <DeviceAssignmentDialog
        open={true}
        onClose={jest.fn()}
        devices={mockDevices}
        selectedIds={[]}
        onConfirm={jest.fn()}
      />
    );

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    expect(checkboxes[0]).toBeChecked();
    expect(screen.getByText('1 of 3 selected')).toBeInTheDocument();
  });

  it('confirm returns selected IDs', () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    render(
      <DeviceAssignmentDialog
        open={true}
        onClose={onClose}
        devices={mockDevices}
        selectedIds={[]}
        onConfirm={onConfirm}
      />
    );

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[2]);

    fireEvent.click(screen.getByText(/^Confirm/));

    expect(onConfirm).toHaveBeenCalledWith([101, 103]);
    expect(onClose).toHaveBeenCalled();
  });

  it('shows selection count in footer', () => {
    render(
      <DeviceAssignmentDialog
        open={true}
        onClose={jest.fn()}
        devices={mockDevices}
        selectedIds={[102]}
        onConfirm={jest.fn()}
      />
    );

    expect(screen.getByText('1 of 3 selected')).toBeInTheDocument();
  });

  it('shows empty state when no devices', () => {
    render(
      <DeviceAssignmentDialog
        open={true}
        onClose={jest.fn()}
        devices={[]}
        selectedIds={[]}
        onConfirm={jest.fn()}
      />
    );

    expect(screen.getByText('No devices available')).toBeInTheDocument();
  });

  it('shows no match message when search has no results', () => {
    render(
      <DeviceAssignmentDialog
        open={true}
        onClose={jest.fn()}
        devices={mockDevices}
        selectedIds={[]}
        onConfirm={jest.fn()}
      />
    );

    const searchInput = screen.getByPlaceholderText('Search devices...');
    fireEvent.change(searchInput, { target: { value: 'ZZZZ' } });

    expect(screen.getByText('No devices match your search')).toBeInTheDocument();
  });
});
