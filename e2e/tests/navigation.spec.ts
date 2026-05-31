import { test, expect } from '@playwright/test';

const majorRoutes = [
  '/devices',
  '/channels',
  '/users',
  '/servers',
];

const allRoutes = [
  '/devices',
  '/channels',
  '/users',
  '/servers',
  '/locations',
  '/cctv',
  '/logs',
  '/managers',
  '/settings',
  '/ai-bots',
  '/provision',
  '/server-config',
  '/sip-gateways',
  '/talk-online',
  '/users-online',
];

test.describe('Navigation', () => {
  test('sidebar navigation works', async ({ page }) => {
    for (const route of majorRoutes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });

      // Verify we stayed on the expected page (not redirected to login)
      await page.waitForTimeout(2_000);
      expect(page.url()).toContain(route);
    }
  });

  test('can navigate to all major pages', async ({ page }) => {
    for (const route of allRoutes) {
      await page.goto(route, { waitUntil: 'domcontentloaded' });

      // Verify the page did not crash (no unhandled error boundary)
      const errorBoundary = page.locator(
        '[class*="error-boundary"], [class*="ErrorBoundary"], [data-testid="error"]',
      );
      const errorCount = await errorBoundary.count();
      expect(errorCount, `Error boundary appeared on ${route}`).toBe(0);

      // Ensure we are not on a generic error page
      const bodyText = await page.textContent('body');
      expect(bodyText).not.toContain('Application error');
    }
  });
});
