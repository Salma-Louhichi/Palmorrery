import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests. Without SMOKE_URL they run against a local `vite preview` of the build (CI
 * and local); with it, against a deployed site (the post-deploy smoke test).
 */
const deployed = process.env.SMOKE_URL;

export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  // Each test renders WebGL in software: more than two at once starves them of CPU.
  workers: process.env.CI ? 1 : 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: deployed ?? 'http://localhost:4173',
    trace: 'retain-on-failure',
    // Software WebGL, so the 3D scene renders on CI machines without a GPU.
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: deployed
    ? undefined
    : {
        command: 'npm run preview',
        url: 'http://localhost:4173',
        reuseExistingServer: !process.env.CI,
      },
});
