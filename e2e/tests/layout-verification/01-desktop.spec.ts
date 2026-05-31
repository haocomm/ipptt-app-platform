import { test, expect } from '@playwright/test';
import { assertNoHorizontalScroll, waitForPageStable } from './layout-helpers';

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

test.describe('Desktop layout (1280x900)', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  for (const { path, name } of AUTH_ROUTES) {
    test(`${name} has no regression at 1280px`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await waitForPageStable(page);
      await assertNoHorizontalScroll(page);
      await expect(page).toHaveScreenshot(`desktop-${name}.png`, { maxDiffPixels: 100 });
    });
  }
});

test.describe('Login pages (unauthenticated)', () => {
  test.use({ viewport: { width: 1280, height: 900 }, storageState: undefined });

  for (const { path, name } of UNAUTH_ROUTES) {
    test(`${name} has no regression at 1280px`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'networkidle' });
      await waitForPageStable(page);
      await assertNoHorizontalScroll(page);
      await expect(page).toHaveScreenshot(`desktop-${name}.png`, { maxDiffPixels: 100 });
    });
  }
});

test.describe('Sidebar and Header visibility at desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('sidebar and header visible on dashboard', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await waitForPageStable(page);
    await expect(page.locator('.MuiDrawer-root')).toBeVisible();
    await expect(page.locator('header')).toBeVisible();
  });
});
