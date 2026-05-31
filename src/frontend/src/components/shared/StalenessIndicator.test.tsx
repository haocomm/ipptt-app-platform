import { render } from '@testing-library/react';
import { StalenessIndicator } from './StalenessIndicator';

describe('StalenessIndicator', () => {
  it('renders nothing when lastUpdated is null', () => {
    const { container } = render(<StalenessIndicator lastUpdated={null} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when loading is true', () => {
    const { container } = render(<StalenessIndicator lastUpdated={Date.now()} loading />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when age < 60s', () => {
    const { container } = render(<StalenessIndicator lastUpdated={Date.now() - 10_000} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders warning Chip when age is 1-5 min', () => {
    const { getByText } = render(<StalenessIndicator lastUpdated={Date.now() - 120_000} />);
    expect(getByText(/Last updated.*ago/)).toBeInTheDocument();
  });

  it('renders error Chip when age > 15 min', () => {
    const { getByText } = render(<StalenessIndicator lastUpdated={Date.now() - 1_000_000} />);
    expect(getByText(/Last updated.*ago/)).toBeInTheDocument();
  });
});
