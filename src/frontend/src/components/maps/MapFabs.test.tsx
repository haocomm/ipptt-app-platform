import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MapFabs } from './MapFabs';
import { ThemeProvider, createTheme } from '@mui/material';

const theme = createTheme();

const renderWithTheme = (ui: React.ReactElement) =>
  render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe('MapFabs', () => {
  it('renders all 4 FABs with correct aria-labels', () => {
    renderWithTheme(<MapFabs />);
    expect(screen.getByLabelText('Back to devices')).toBeInTheDocument();
    expect(screen.getByLabelText('Locate me')).toBeInTheDocument();
    expect(screen.getByLabelText('Toggle layers')).toBeInTheDocument();
    expect(screen.getByLabelText('Draw geofence')).toBeInTheDocument();
  });

  it('calls onLocateMe when locate me FAB is clicked', () => {
    const onLocateMe = jest.fn();
    renderWithTheme(<MapFabs onLocateMe={onLocateMe} />);
    fireEvent.click(screen.getByLabelText('Locate me'));
    expect(onLocateMe).toHaveBeenCalledTimes(1);
  });

  it('calls onToggleLayers when layers FAB is clicked', () => {
    const onToggleLayers = jest.fn();
    renderWithTheme(<MapFabs onToggleLayers={onToggleLayers} />);
    fireEvent.click(screen.getByLabelText('Toggle layers'));
    expect(onToggleLayers).toHaveBeenCalledTimes(1);
  });

  it('calls onDrawGeofence when draw geofence FAB is clicked', () => {
    const onDrawGeofence = jest.fn();
    renderWithTheme(<MapFabs onDrawGeofence={onDrawGeofence} />);
    fireEvent.click(screen.getByLabelText('Draw geofence'));
    expect(onDrawGeofence).toHaveBeenCalledTimes(1);
  });

  it('calls onBack when menu FAB is clicked', () => {
    const onBack = jest.fn();
    renderWithTheme(<MapFabs onBack={onBack} />);
    fireEvent.click(screen.getByLabelText('Back to devices'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('shows CircularProgress when locating is true', () => {
    renderWithTheme(<MapFabs locating={true} />);
    const progress = document.querySelector('.MuiCircularProgress-root');
    expect(progress).toBeInTheDocument();
  });

  it('uses secondary color for draw FAB when drawMode is not none', () => {
    const { container } = renderWithTheme(<MapFabs drawMode="circle" />);
    const drawFab = screen.getByLabelText('Draw geofence');
    expect(drawFab).toBeInTheDocument();
    // Secondary color FAB has different class
    expect(drawFab.className).toContain('MuiFab-secondary');
  });

  it('disables locate me FAB when locating is true', () => {
    renderWithTheme(<MapFabs locating={true} />);
    const locateFab = screen.getByLabelText('Locate me');
    expect(locateFab).toBeDisabled();
  });
});
