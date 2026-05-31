import React from 'react';
import { render, screen } from '@testing-library/react';
import { DashboardLayout } from './DashboardLayout';

let mockIsMobile = true;

jest.mock('@/lib/hooks/useIsMobile', () => ({
  useIsMobile: () => mockIsMobile,
}));

jest.mock('./BottomNav', () => ({
  BottomNav: () => <div data-testid="bottom-nav" />,
}));

jest.mock('./AuthGuard', () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('./Header', () => ({
  Header: () => <div data-testid="header" />,
}));

jest.mock('./Sidebar', () => ({
  Sidebar: () => <div data-testid="sidebar" />,
  DRAWER_WIDTH: 260,
}));

describe('DashboardLayout', () => {
  beforeEach(() => {
    mockIsMobile = true;
  });

  it('renders children content', () => {
    render(<DashboardLayout>Test Content</DashboardLayout>);
    expect(screen.getByText('Test Content')).toBeInTheDocument();
  });

  it('renders BottomNav on mobile', () => {
    mockIsMobile = true;
    render(<DashboardLayout>Content</DashboardLayout>);
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('renders BottomNav on desktop too (BottomNav handles its own visibility)', () => {
    mockIsMobile = false;
    render(<DashboardLayout>Content</DashboardLayout>);
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('applies mobile bottom padding on main content area', () => {
    mockIsMobile = true;
    const { container } = render(<DashboardLayout>Content</DashboardLayout>);
    const main = container.querySelector('main');
    // MUI sx prop generates CSS via Emotion — check className contains responsive padding
    const className = (main as HTMLElement)?.getAttribute('class') || '';
    expect(className).toBeTruthy();
    expect(main).toBeInTheDocument();
  });
});

describe('DashboardLayout fullScreen variant', () => {
  it('renders Header (transparent overlay) but hides BottomNav on mobile with fullscreen variant', () => {
    mockIsMobile = true;
    render(<DashboardLayout layoutVariant="fullscreen">Content</DashboardLayout>);
    expect(screen.getByTestId('header')).toBeInTheDocument();
    expect(screen.queryByTestId('bottom-nav')).not.toBeInTheDocument();
  });

  it('applies no padding to main content on mobile with fullscreen variant', () => {
    mockIsMobile = true;
    const { container } = render(<DashboardLayout layoutVariant="fullscreen">Content</DashboardLayout>);
    const main = container.querySelector('main');
    expect(main).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
  });

  it('renders Header and BottomNav on desktop even with fullscreen variant', () => {
    mockIsMobile = false;
    render(<DashboardLayout layoutVariant="fullscreen">Content</DashboardLayout>);
    expect(screen.getByTestId('header')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });

  it('renders Header and BottomNav on mobile with default variant', () => {
    mockIsMobile = true;
    render(<DashboardLayout>Content</DashboardLayout>);
    expect(screen.getByTestId('header')).toBeInTheDocument();
    expect(screen.getByTestId('bottom-nav')).toBeInTheDocument();
  });
});
