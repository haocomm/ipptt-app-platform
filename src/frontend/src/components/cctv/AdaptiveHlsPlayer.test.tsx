import React from 'react';
import { render, screen } from '@testing-library/react';
import { AdaptiveHlsPlayer } from './AdaptiveHlsPlayer';
import { ThemeProvider, createTheme } from '@mui/material';

const theme = createTheme();

jest.mock('@/lib/hooks/useNetworkQuality', () => ({
  useNetworkQuality: () => '4g',
}));

const renderWithTheme = (ui: React.ReactElement) =>
  render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe('AdaptiveHlsPlayer', () => {
  it('renders the video element', () => {
    renderWithTheme(<AdaptiveHlsPlayer url="https://example.com/stream.m3u8" />);
    const video = document.querySelector('video');
    expect(video).toBeInTheDocument();
    expect(video).toHaveAttribute('playsinline');
  });

  it('renders placeholder when url is empty', () => {
    renderWithTheme(<AdaptiveHlsPlayer url="" />);
    expect(screen.getByText('Select a camera to view stream')).toBeInTheDocument();
  });

  it('renders quality badge with network type', () => {
    renderWithTheme(<AdaptiveHlsPlayer url="https://example.com/stream.m3u8" />);
    expect(screen.getByText('4g')).toBeInTheDocument();
  });

  it('shows unsupported browser error when HLS not available', () => {
    renderWithTheme(<AdaptiveHlsPlayer url="https://example.com/stream.m3u8" />);
    expect(screen.getByText('HLS playback is not supported in this browser.')).toBeInTheDocument();
  });

  it('shows stream URL in error state', () => {
    renderWithTheme(<AdaptiveHlsPlayer url="https://example.com/stream.m3u8" />);
    expect(screen.getByText(/example\.com/)).toBeInTheDocument();
  });
});
