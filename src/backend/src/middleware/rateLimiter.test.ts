import { authRateLimiter, apiRateLimiter } from './rateLimiter';

describe('rateLimiter middleware', () => {
  it('authRateLimiter should be defined and be a function', () => {
    expect(authRateLimiter).toBeDefined();
    expect(typeof authRateLimiter).toBe('function');
  });

  it('apiRateLimiter should be defined and be a function', () => {
    expect(apiRateLimiter).toBeDefined();
    expect(typeof apiRateLimiter).toBe('function');
  });
});
