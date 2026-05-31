import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  timeout: 30_000,

  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],

  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'setup',
      testDir: './auth',
      testMatch: 'setup.ts',
    },
    {
      name: 'chromium',
      testDir: './tests',
      testIgnore: '**/layout-verification/**',
      use: {
        ...devices['Desktop Chrome'],
        storageState: '.auth/admin.json',
      },
      dependencies: ['setup'],
    },

    // Layout verification projects — local only, skipped in CI (no screenshot baselines)
    ...(!process.env.CI ? [
      {
        name: 'layout-desktop',
        testDir: './tests/layout-verification',
        testMatch: '01-desktop.spec.ts',
        use: {
          ...devices['Desktop Chrome'],
          viewport: { width: 1280, height: 900 },
          storageState: '.auth/admin.json',
        },
        dependencies: ['setup'],
      },
      {
        name: 'layout-tablet',
        testDir: './tests/layout-verification',
        testMatch: '02-tablet.spec.ts',
        use: {
          ...devices['iPad (gen 7)'],
          storageState: '.auth/admin.json',
        },
        dependencies: ['setup'],
      },
      {
        name: 'layout-phone',
        testDir: './tests/layout-verification',
        testMatch: '03-phone.spec.ts',
        use: {
          ...devices['iPhone SE'],
          storageState: '.auth/admin.json',
        },
        dependencies: ['setup'],
      },
    ] : []),
  ],
});
