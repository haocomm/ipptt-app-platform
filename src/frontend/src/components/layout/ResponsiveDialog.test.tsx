import React from 'react';
import { render, screen } from '@testing-library/react';

const mockUseIsMobile = jest.fn();
jest.mock('@/lib/hooks/useIsMobile', () => ({
  useIsMobile: () => mockUseIsMobile(),
}));

const MockDialog = jest.fn(({ children, ...props }: any) => (
  <div data-testid="mock-dialog" data-fullscreen={String(props.fullScreen)} data-maxwidth={String(props.maxWidth ?? '')} data-fullwidth={String(props.fullWidth ?? '')}>
    {children}
  </div>
));
jest.mock('@mui/material', () => ({
  Dialog: (props: any) => MockDialog(props),
}));

import { ResponsiveDialog } from './ResponsiveDialog';

describe('ResponsiveDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseIsMobile.mockReturnValue(false);
  });

  it('renders children', () => {
    render(
      <ResponsiveDialog open={true}>
        <span data-testid="dialog-child">Hello</span>
      </ResponsiveDialog>
    );
    expect(screen.getByTestId('dialog-child')).toBeInTheDocument();
  });

  it('passes fullScreen=true when useIsMobile returns true', () => {
    mockUseIsMobile.mockReturnValue(true);
    render(
      <ResponsiveDialog open={true}>
        <span>Content</span>
      </ResponsiveDialog>
    );
    expect(MockDialog).toHaveBeenCalledWith(
      expect.objectContaining({ fullScreen: true })
    );
  });

  it('passes fullScreen=false when useIsMobile returns false', () => {
    mockUseIsMobile.mockReturnValue(false);
    render(
      <ResponsiveDialog open={true}>
        <span>Content</span>
      </ResponsiveDialog>
    );
    expect(MockDialog).toHaveBeenCalledWith(
      expect.objectContaining({ fullScreen: false })
    );
  });

  it('forwards standard Dialog props (maxWidth, fullWidth, open, onClose)', () => {
    const onClose = jest.fn();
    render(
      <ResponsiveDialog open={true} maxWidth="sm" fullWidth={true} onClose={onClose}>
        <span>Content</span>
      </ResponsiveDialog>
    );
    expect(MockDialog).toHaveBeenCalledWith(
      expect.objectContaining({
        open: true,
        maxWidth: 'sm',
        fullWidth: true,
        onClose,
      })
    );
  });

  it('forceFullScreen=true overrides useIsMobile to true', () => {
    mockUseIsMobile.mockReturnValue(false);
    render(
      <ResponsiveDialog open={true} forceFullScreen={true}>
        <span>Content</span>
      </ResponsiveDialog>
    );
    expect(MockDialog).toHaveBeenCalledWith(
      expect.objectContaining({ fullScreen: true })
    );
  });

  it('forceFullScreen=false overrides useIsMobile to false', () => {
    mockUseIsMobile.mockReturnValue(true);
    render(
      <ResponsiveDialog open={true} forceFullScreen={false}>
        <span>Content</span>
      </ResponsiveDialog>
    );
    expect(MockDialog).toHaveBeenCalledWith(
      expect.objectContaining({ fullScreen: false })
    );
  });
});
