import { type Page, expect } from '@playwright/test';

export async function assertNoHorizontalScroll(page: Page): Promise<void> {
  const hasOverflow = await page.evaluate(
    () => document.body.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasOverflow, 'Page has unexpected horizontal scroll').toBe(false);
}

export async function assertBottomNavVisible(page: Page): Promise<void> {
  const nav = page.locator('.MuiBottomNavigation-root');
  await expect(nav, 'Bottom nav should be visible').toBeVisible();
}

export async function assertBottomNavHidden(page: Page): Promise<void> {
  const nav = page.locator('.MuiBottomNavigation-root');
  await expect(nav, 'Bottom nav should be hidden').not.toBeVisible();
}

export async function waitForPageStable(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
}
