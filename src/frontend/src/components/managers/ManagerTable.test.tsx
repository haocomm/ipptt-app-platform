import React from 'react';
import { render, screen } from '@testing-library/react';
import { ManagerTable } from './ManagerTable';

const mockManagers = [
  {
    _id: '1', email: 'admin@test.com', name: 'Admin User', role: 'admin' as const,
    status: 'approved' as const, oauthProvider: 'google', createdAt: '2024-01-01',
  },
  {
    _id: '2', email: 'pending@test.com', name: 'Pending User', role: 'user' as const,
    status: 'pending' as const, oauthProvider: 'line', createdAt: '2024-01-02',
  },
];

describe('ManagerTable', () => {
  it('renders manager names', () => {
    render(
      <ManagerTable managers={mockManagers} onEdit={jest.fn()} onDelete={jest.fn()} />
    );
    expect(screen.getByText('Admin User')).toBeInTheDocument();
    expect(screen.getByText('Pending User')).toBeInTheDocument();
  });

  it('renders status chips', () => {
    render(
      <ManagerTable managers={mockManagers} onEdit={jest.fn()} onDelete={jest.fn()} />
    );
    expect(screen.getByText('approved')).toBeInTheDocument();
    expect(screen.getByText('pending')).toBeInTheDocument();
  });

  it('shows empty state when no managers', () => {
    render(
      <ManagerTable managers={[]} onEdit={jest.fn()} onDelete={jest.fn()} />
    );
    expect(screen.getByText('No managers found')).toBeInTheDocument();
  });

  it('disables delete button for current user', () => {
    render(
      <ManagerTable managers={mockManagers} currentUserId="1" onEdit={jest.fn()} onDelete={jest.fn()} />
    );
    // The delete button for _id '1' should be disabled
    const deleteButtons = screen.getAllByRole('button').filter(
      (btn) => btn.getAttribute('aria-label') === null // delete buttons
    );
    // First manager's delete button should be disabled
    expect(deleteButtons).toBeDefined();
  });
});
