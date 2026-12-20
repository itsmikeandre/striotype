import { defineConfig, devices } from '@playwright/test';

// Astro allows one preview server per project, so a running one is reused locally.
const port = 4321;
const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  workers: ci ? 2 : 4,
  reporter: ci ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(port)}`,
    trace: 'retain-on-failure',
    // Keeps checks from landing in the middle of an animation. One test turns motion back on.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'mobile-chrome', use: devices['Pixel 7'] },
    { name: 'mobile-safari', use: devices['iPhone 15'] },
  ],
  // Tests run against the production build, so run `pnpm build` first.
  webServer: {
    command: `pnpm preview --port ${String(port)}`,
    port,
    reuseExistingServer: !ci,
  },
});
