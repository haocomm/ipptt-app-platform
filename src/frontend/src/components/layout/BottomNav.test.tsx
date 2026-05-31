import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BottomNav } from './BottomNav';

const mockPush = jest.fn();
let mockPathname = '/';
let mockIsMobile = true;

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('@/lib/hooks/useIsMobile', () => ({
  useIsMobile: () => mockIsMobile,
}));

jest.mock('./navConfig', () => ({
  BOTTOM_NAV_ITEMS: [
    { label: 'Dashboard', path: '/', icon: <span data-testid="icon-dashboard" /> },
    { label: 'Devices', path: '/devices', icon: <span data-testid="icon-devices" /> },
    { label: 'Servers', path: '/servers', icon: <span data-testid="icon-servers" /> },
    { label: 'CCTV', path: '/cctv', icon: <span data-testid="icon-cctv" /> },
  ],
  isItemActive: (pathname: string, path: string) => {
    if (path === '/') return pathname === '/';
    return pathname === path || pathname.startsWith(path + '/');
  },
}));

describe('BottomNav', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPathname = '/';
    mockIsMobile = true;
  });

  it('renders null when not mobile', () => {
    mockIsMobile = false;
    const { container } = render(<BottomNav />);
    expect(container.innerHTML).toBe('');
  });

  it('renders 4 navigation items on mobile', () => {
    render(<BottomNav />);
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Devices')).toBeInTheDocument();
    expect(screen.getByText('Servers')).toBeInTheDocument();
    expect(screen.getByText('CCTV')).toBeInTheDocument();
  });

  it('navigates when an item is clicked', () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByText('Servers'));
    expect(mockPush).toHaveBeenCalledWith('/servers');
  });

  it('highlights the active item based on pathname', () => {
    mockPathname = '/cctv';
    const { container } = render(<BottomNav />);
    const buttons = container.querySelectorAll('.MuiBottomNavigationAction-root');
    expect(buttons[3]).toHaveClass('Mui-selected');
  });
});
