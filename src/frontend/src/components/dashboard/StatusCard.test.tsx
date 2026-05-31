import React from 'react';
import { render, screen } from '@testing-library/react';
import { StatusCard } from './StatusCard';

describe('StatusCard', () => {
  it('renders title and value', () => {
    render(<StatusCard icon={<span>icon</span>} title="Devices" value={42} />);
    expect(screen.getByText('Devices')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('renders positive trend', () => {
    render(
      <StatusCard icon={<span>icon</span>} title="Users" value={10} trend={{ value: 5, label: 'vs last week' }} />
    );
    expect(screen.getByText('+5%')).toBeInTheDocument();
    expect(screen.getByText('vs last week')).toBeInTheDocument();
  });

  it('renders negative trend', () => {
    render(
      <StatusCard icon={<span>icon</span>} title="Errors" value={3} trend={{ value: -2 }} />
    );
    expect(screen.getByText('-2%')).toBeInTheDocument();
  });

  it('renders without trend', () => {
    render(<StatusCard icon={<span>icon</span>} title="Total" value="100" />);
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.queryByText('%')).not.toBeInTheDocument();
  });
});
