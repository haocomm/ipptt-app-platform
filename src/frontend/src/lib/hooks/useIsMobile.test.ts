import { renderHook } from '@testing-library/react';
import { useIsMobile } from './useIsMobile';

const mockUseMediaQuery = jest.fn();
const mockUseTheme = jest.fn();

jest.mock('@mui/material', () => ({
  useMediaQuery: () => mockUseMediaQuery(),
  useTheme: () => mockUseTheme(),
}));

describe('useIsMobile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseTheme.mockReturnValue({
      breakpoints: { down: jest.fn(() => '(max-width:899.95px)') },
    });
  });

  it('returns true when media query matches mobile', () => {
    mockUseMediaQuery.mockReturnValue(true);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(true);
  });

  it('returns false when media query does not match', () => {
    mockUseMediaQuery.mockReturnValue(false);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
  });
});
