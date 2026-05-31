import React from 'react';
import { render, screen } from '@testing-library/react';
import { DeviceStatusIndicator } from './DeviceStatusIndicator';

describe('DeviceStatusIndicator', () => {
  it('renders Online status', () => {
    render(<DeviceStatusIndicator status="online" isMuted={false} />);
    expect(screen.getByText('Online')).toBeInTheDocument();
  });

  it('renders Offline status', () => {
    render(<DeviceStatusIndicator status="offline" isMuted={false} />);
    expect(screen.getByText('Offline')).toBeInTheDocument();
  });

  it('renders Muted when isMuted is true', () => {
    render(<DeviceStatusIndicator status="online" isMuted={true} />);
    expect(screen.getByText('Muted')).toBeInTheDocument();
  });
});
