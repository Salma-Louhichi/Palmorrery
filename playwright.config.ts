import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests. Without SMOKE_URL they run against a local `vite preview` of the build (CI
 * and local); with it, against a deployed site (the post-deploy smoke test).
 */
const deployed = process.env.SMOKE_URL;
/** The site's path: /Palmorrery/ when built for GitHub Pages (BASE_PATH), else /. */
const local = `http://localhost:4173${process.env.BASE_PATH ?? '/'}`;

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  // Each test renders WebGL in software: more than two at once starves them of CPU.
  workers: process.env.CI ? 1 : 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: deployed ?? local,
    // The page's language depends on both: fixed, so tests don't depend on where they run.
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
    // Software WebGL, so the 3D scene renders on CI machines without a GPU.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: deployed
    ? undefined
    : {
        command: 'npm run preview',
        url: local,
        reuseExistingServer: !process.env.CI,
      },
});
