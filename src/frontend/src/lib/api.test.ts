/**
 * Tests for the Axios API client configuration.
 * Since interceptors are side-effect-based, we test them indirectly.
 */

describe('API Client', () => {
  let api: any;

  beforeEach(() => {
    jest.resetModules();
    // Mock localStorage
    const store: Record<string, string> = {};
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: jest.fn((key: string) => store[key] || null),
        setItem: jest.fn((key: string, val: string) => { store[key] = val; }),
        removeItem: jest.fn((key: string) => { delete store[key]; }),
      },
      writable: true,
    });
  });

  it('creates axios instance with /api baseURL', () => {
    api = require('./api').default;
    expect(api.defaults.baseURL).toBe('/api');
  });

  it('has request interceptors configured', () => {
    api = require('./api').default;
    // Axios stores interceptors in handlers array
    expect(api.interceptors.request.handlers.length).toBeGreaterThan(0);
  });

  it('has response interceptors configured', () => {
    api = require('./api').default;
    expect(api.interceptors.response.handlers.length).toBeGreaterThan(0);
  });
});
