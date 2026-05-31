import { test, expect } from '@playwright/test';

test.describe('Devices', () => {
  test('devices page loads', async ({ page }) => {
    await page.goto('/devices', { waitUntil: 'domcontentloaded' });

    // Should stay on /devices (not redirect to login)
    await page.waitForTimeout(3_000);
    expect(page.url()).toContain('/devices');

    // Page should have visible content
    await expect(page.locator('body')).not.toBeEmpty();
  });
});
