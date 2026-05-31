import { render, screen, act } from '@testing-library/react';
import { SyncToastProvider } from './SyncToastProvider';
import { offlineEvents } from '@/lib/offlineEvents';

describe('SyncToastProvider', () => {
  afterEach(() => {
    offlineEvents.removeAllListeners();
  });

  it('shows "Saved offline" toast on mutation:queued event', () => {
    render(
      <SyncToastProvider>
        <div>test content</div>
      </SyncToastProvider>
    );

    act(() => {
      offlineEvents.emit('mutation:queued', undefined);
    });

    expect(screen.getByText('Saved offline — will submit when back online')).toBeInTheDocument();
  });

  it('shows "Submission failed" toast on mutation:failed event', () => {
    render(
      <SyncToastProvider>
        <div>test content</div>
      </SyncToastProvider>
    );

    act(() => {
      offlineEvents.emit('mutation:failed', { id: 'test-id', error: 'HTTP 500' });
    });

    expect(screen.getByText('Submission failed')).toBeInTheDocument();
  });

  it('renders children', () => {
    render(
      <SyncToastProvider>
        <div data-testid="child">child content</div>
      </SyncToastProvider>
    );

    expect(screen.getByTestId('child')).toBeInTheDocument();
  });
});
