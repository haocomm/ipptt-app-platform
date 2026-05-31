import { test, expect } from '@playwright/test';

test.describe('Authentication', () => {
  test('approved admin can access dashboard', async ({ page }) => {
    // Uses admin storageState from playwright config
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Wait for client-side auth check and rendering
    await page.waitForTimeout(3_000);

    // Should NOT be redirected to login
    expect(page.url()).not.toContain('/login');
  });
});
