import { render, screen, fireEvent } from '@testing-library/react';
import { SyncStatusBadge } from './SyncStatusBadge';

const mockFlush = jest.fn();
let mockReturn: {
  status: 'idle' | 'syncing' | 'error';
  queuedCount: number;
  lastSyncAttempt: number | null;
  flush: jest.Mock;
} = {
  status: 'idle',
  queuedCount: 0,
  lastSyncAttempt: null,
  flush: mockFlush,
};

jest.mock('@/lib/hooks/useOfflineSync', () => ({
  useOfflineSync: () => mockReturn,
}));

describe('SyncStatusBadge', () => {
  beforeEach(() => {
    mockFlush.mockClear();
    mockReturn = {
      status: 'idle',
      queuedCount: 0,
      lastSyncAttempt: null,
      flush: mockFlush,
    };
  });

  it('shows "All synced" tooltip when idle with no pending items', () => {
    render(<SyncStatusBadge />);
    expect(screen.getByLabelText('All synced')).toBeInTheDocument();
  });

  it('shows pending count in tooltip when items are queued', () => {
    mockReturn.queuedCount = 3;
    render(<SyncStatusBadge />);
    expect(screen.getByLabelText('3 pending — click to sync')).toBeInTheDocument();
  });

  it('shows syncing spinner during active sync', () => {
    mockReturn.status = 'syncing';
    render(<SyncStatusBadge />);
    expect(screen.getByLabelText('Syncing...')).toBeInTheDocument();
  });

  it('shows error state with retry tooltip', () => {
    mockReturn.status = 'error';
    render(<SyncStatusBadge />);
    expect(screen.getByLabelText('Sync failed — click to retry')).toBeInTheDocument();
  });

  it('calls flush when clicked', () => {
    mockReturn.queuedCount = 2;
    render(<SyncStatusBadge />);
    fireEvent.click(screen.getByLabelText('2 pending — click to sync'));
    expect(mockFlush).toHaveBeenCalledTimes(1);
  });
});
