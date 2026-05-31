import { test, expect } from '@playwright/test';
import { assertNoHorizontalScroll, assertBottomNavHidden, waitForPageStable } from './layout-helpers';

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

test.describe('Tablet layout (768x1024)', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  for (const { path, name } of AUTH_ROUTES) {
    test(`${name} renders correctly at 768px`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await waitForPageStable(page);
      await assertNoHorizontalScroll(page);
      await assertBottomNavHidden(page);
      await expect(page).toHaveScreenshot(`tablet-${name}.png`, { maxDiffPixels: 100 });
    });
  }
});

test.describe('Login pages (unauthenticated)', () => {
  test.use({ viewport: { width: 768, height: 1024 }, storageState: undefined });

  for (const { path, name } of UNAUTH_ROUTES) {
    test(`${name} renders correctly at 768px`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await waitForPageStable(page);
      await assertNoHorizontalScroll(page);
      await expect(page).toHaveScreenshot(`tablet-${name}.png`, { maxDiffPixels: 100 });
    });
  }
});

test.describe('Sidebar visibility at tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('sidebar visible, bottom nav hidden on dashboard', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await waitForPageStable(page);
    await expect(page.locator('.MuiDrawer-root')).toBeVisible();
    await assertBottomNavHidden(page);
  });
});
