import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Chip, Typography } from '@mui/material';
import { MobileCard } from './MobileCard';

describe('MobileCard', () => {
  it('renders title text', () => {
    render(<MobileCard title="Test Device">Content</MobileCard>);
    expect(screen.getByText('Test Device')).toBeInTheDocument();
  });

  it('renders subtitle', () => {
    render(<MobileCard title="Test" subtitle="test@example.com">Content</MobileCard>);
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
  });

  it('renders statusChip', () => {
    render(
      <MobileCard title="Test" statusChip={<Chip label="online" />}>
        Content
      </MobileCard>
    );
    expect(screen.getByText('online')).toBeInTheDocument();
  });

  it('renders children', () => {
    render(
      <MobileCard title="Test">
        <Typography>Detail content</Typography>
      </MobileCard>
    );
    expect(screen.getByText('Detail content')).toBeInTheDocument();
  });

  it('renders actions', () => {
    render(
      <MobileCard title="Test" actions={<button>Action</button>}>
        Content
      </MobileCard>
    );
    expect(screen.getByText('Action')).toBeInTheDocument();
  });

  it('calls onClick when card is clicked', () => {
    const handleClick = jest.fn();
    render(<MobileCard title="Test" onClick={handleClick}>Content</MobileCard>);
    fireEvent.click(screen.getByText('Test'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('renders without children (empty state)', () => {
    render(<MobileCard title="Test" />);
    expect(screen.getByText('Test')).toBeInTheDocument();
  });

  it('renders title as ReactNode when not a string', () => {
    render(
      <MobileCard title={<Typography variant="h6">Custom Title</Typography>}>
        Content
      </MobileCard>
    );
    expect(screen.getByText('Custom Title')).toBeInTheDocument();
  });

  it('does not render CardActions when actions not provided', () => {
    const { container } = render(<MobileCard title="Test">Content</MobileCard>);
    // MUI CardActions should not be in the DOM
    const cardActions = container.querySelector('.MuiCardActions-root');
    expect(cardActions).toBeNull();
  });
});
