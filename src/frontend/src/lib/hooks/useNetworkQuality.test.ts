import { renderHook } from '@testing-library/react';
import { useNetworkQuality } from './useNetworkQuality';

let mockEffectiveType = '4g';
let mockAddEventListener: jest.Mock;
let mockRemoveEventListener: jest.Mock;

beforeAll(() => {
  mockAddEventListener = jest.fn();
  mockRemoveEventListener = jest.fn();

  Object.defineProperty(navigator, 'connection', {
    configurable: true,
    get() {
      return {
        effectiveType: mockEffectiveType,
        addEventListener: mockAddEventListener,
        removeEventListener: mockRemoveEventListener,
      };
    },
  });
});

describe('useNetworkQuality', () => {
  it('returns 4g when effectiveType is 4g', () => {
    mockEffectiveType = '4g';
    const { result } = renderHook(() => useNetworkQuality());
    expect(result.current).toBe('4g');
  });

  it('returns 3g when effectiveType is 3g', () => {
    mockEffectiveType = '3g';
    const { result } = renderHook(() => useNetworkQuality());
    expect(result.current).toBe('3g');
  });

  it('returns 2g when effectiveType is 2g', () => {
    mockEffectiveType = '2g';
    const { result } = renderHook(() => useNetworkQuality());
    expect(result.current).toBe('2g');
  });

  it('returns unknown when navigator.connection is not available', () => {
    const origConnection = Object.getOwnPropertyDescriptor(navigator, 'connection');
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get() { return undefined; },
    });

    const { result } = renderHook(() => useNetworkQuality());
    expect(result.current).toBe('unknown');

    if (origConnection) {
      Object.defineProperty(navigator, 'connection', origConnection);
    }
  });

  it('adds event listener on mount', () => {
    mockEffectiveType = '4g';
    renderHook(() => useNetworkQuality());
    expect(mockAddEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });
});
