import { test as setup, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const AUTH_STATE_PATH = '.auth/admin.json';

setup('authenticate as admin', async ({ page }) => {
  // Obtain JWT tokens via the test-only login endpoint
  const response = await fetch(`${BASE_URL}/api/auth/test-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'e2e-admin@test.local' }),
  });

  expect(response.ok, 'test-login should succeed — ensure backend runs with NODE_ENV=test and seed data exists').toBeTruthy();

  const { data } = (await response.json()) as {
    success: boolean;
    data: { accessToken: string; refreshToken: string };
  };

  // Inject tokens into localStorage
  await page.goto(BASE_URL);
  await page.evaluate(
    ({ accessToken, refreshToken }) => {
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
    },
    data,
  );

  // Persist the authenticated state to disk
  await page.context().storageState({ path: AUTH_STATE_PATH });
});
