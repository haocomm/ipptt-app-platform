import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from './auth';

// Mock the api module
jest.mock('./api', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

const api = require('./api').default;

function TestConsumer() {
  const { user, isAuthenticated, isAdmin, isPending, isApproved, isLoading } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="admin">{String(isAdmin)}</span>
      <span data-testid="pending">{String(isPending)}</span>
      <span data-testid="approved">{String(isApproved)}</span>
      <span data-testid="user">{user ? user.name : 'null'}</span>
    </div>
  );
}

describe('AuthProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
  });

  it('starts in loading state then resolves to unauthenticated when no token', async () => {
    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
  });

  it('fetches user when access token exists', async () => {
    localStorage.setItem('accessToken', 'test-token');
    api.get.mockResolvedValue({
      data: {
        success: true,
        data: { _id: '1', email: 'a@b.com', name: 'Admin', role: 'admin', status: 'approved' },
      },
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user').textContent).toBe('Admin');
    });
    expect(screen.getByTestId('admin').textContent).toBe('true');
    expect(screen.getByTestId('approved').textContent).toBe('true');
  });

  it('sets isPending when user status is pending', async () => {
    localStorage.setItem('accessToken', 'test-token');
    api.get.mockResolvedValue({
      data: {
        success: true,
        data: { _id: '1', email: 'a@b.com', name: 'New User', role: 'user', status: 'pending' },
      },
    });

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('pending').textContent).toBe('true');
    });
  });

  it('clears tokens on API failure', async () => {
    localStorage.setItem('accessToken', 'bad-token');
    api.get.mockRejectedValue(new Error('Unauthorized'));

    render(
      <AuthProvider>
        <TestConsumer />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
    expect(screen.getByTestId('authenticated').textContent).toBe('false');
    expect(localStorage.getItem('accessToken')).toBeNull();
  });
});
