import { defineConfig, devices } from '@playwright/test';
import path from 'path';

const ROOT = path.resolve(__dirname, '..');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['html', { outputFolder: 'playwright-report' }], ['list']],
  expect: { timeout: 15000 },

  use: {
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
    actionTimeout: 10000,
  },

  // Auto-start all 3 Next.js apps before running tests.
  // Each app waits until its port responds before tests begin.
  webServer: [
    {
      command: 'npm run dev -- -p 3000',
      cwd:     path.join(ROOT, 'customer-app'),
      url:     'http://localhost:3000',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- -p 3001',
      cwd:     path.join(ROOT, 'shop-dashboard'),
      url:     'http://localhost:3001',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- -p 3002',
      cwd:     path.join(ROOT, 'shop-admin'),
      url:     'http://localhost:3002',
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],

  projects: [
    {
      name: 'customer-app',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3000' },
      testMatch: '**/customer-app/**/*.spec.ts',
    },
    {
      name: 'shop-dashboard',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3001' },
      testMatch: '**/shop-dashboard/**/*.spec.ts',
    },
    {
      name: 'shop-admin',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3002' },
      testMatch: '**/shop-admin/**/*.spec.ts',
    },
  ],
});
