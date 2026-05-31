import React from 'react';
import { render, screen } from '@testing-library/react';
import { AuthGuard } from './AuthGuard';

const mockUseAuth = jest.fn();
jest.mock('@/lib/auth', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockReplace = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

describe('AuthGuard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows loading spinner when isLoading', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: false, isLoading: true, user: null, logout: jest.fn(),
    });

    render(<AuthGuard><div>Content</div></AuthGuard>);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('returns null and redirects when not authenticated', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: false, isLoading: false, user: null, logout: jest.fn(),
    });

    const { container } = render(<AuthGuard><div>Content</div></AuthGuard>);
    expect(container.innerHTML).toBe('');
  });

  it('shows pending approval card when status is pending', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true, isLoading: false,
      user: { status: 'pending' }, logout: jest.fn(),
    });

    render(<AuthGuard><div>Content</div></AuthGuard>);
    expect(screen.getByText('Waiting for Approval')).toBeInTheDocument();
  });

  it('shows access denied card when status is rejected', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true, isLoading: false,
      user: { status: 'rejected' }, logout: jest.fn(),
    });

    render(<AuthGuard><div>Content</div></AuthGuard>);
    expect(screen.getByText('Access Denied')).toBeInTheDocument();
  });

  it('renders children when approved', () => {
    mockUseAuth.mockReturnValue({
      isAuthenticated: true, isLoading: false,
      user: { status: 'approved' }, logout: jest.fn(),
    });

    render(<AuthGuard><div>Protected Content</div></AuthGuard>);
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });
});
