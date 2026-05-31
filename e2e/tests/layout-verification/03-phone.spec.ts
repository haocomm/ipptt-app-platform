import { test, expect } from '@playwright/test';
import { assertNoHorizontalScroll, assertBottomNavVisible, waitForPageStable } from './layout-helpers';

const AUTH_ROUTES = [
  { path: '/', name: 'dashboard' },
  { path: '/devices', name: 'devices' },
  { path: '/locations', name: 'locations' },
  { path: '/cctv', name: 'cctv' },
  { path: '/channels', name: 'channels' },
  { path: '/managers', name: 'managers' },
  { path: '/users', name: 'users' },
  { path: '/users-online', name: 'users-online' },
  { path: '/servers', name: 'servers' },
  { path: '/server-config', name: 'server-config' },
  { path: '/ai-bots', name: 'ai-bots' },
  { path: '/logs', name: 'logs' },
  { path: '/provision', name: 'provision' },
  { path: '/sip-gateways', name: 'sip-gateways' },
  { path: '/settings', name: 'settings' },
  { path: '/talk-online', name: 'talk-online' },
];

const UNAUTH_ROUTES = [
  { path: '/login', name: 'login' },
  { path: '/login/callback', name: 'login-callback' },
];

test.describe('Phone layout (375x667)', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  for (const { path, name } of AUTH_ROUTES) {
    test(`${name} renders correctly at 375px`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await waitForPageStable(page);
      await assertNoHorizontalScroll(page);
      await assertBottomNavVisible(page);
      await expect(page).toHaveScreenshot(`phone-${name}.png`, { maxDiffPixels: 100 });
    });
  }
});

test.describe('Login pages (unauthenticated)', () => {
  test.use({ viewport: { width: 375, height: 667 }, storageState: undefined });

  for (const { path, name } of UNAUTH_ROUTES) {
    test(`${name} renders correctly at 375px`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await waitForPageStable(page);
      await assertNoHorizontalScroll(page);
      await expect(page).toHaveScreenshot(`phone-${name}.png`, { maxDiffPixels: 100 });
    });
  }
});

test.describe('BottomNav visibility at phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('bottom nav visible, sidebar hidden on dashboard', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await waitForPageStable(page);
    await assertBottomNavVisible(page);
    await expect(page.locator('.MuiDrawer-root')).not.toBeVisible();
  });
});
