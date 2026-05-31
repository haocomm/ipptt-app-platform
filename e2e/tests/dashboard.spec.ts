import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test('dashboard page loads without redirect', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Wait for client-side auth check
    await page.waitForTimeout(3_000);
    expect(page.url()).not.toContain('/login');
  });
});
