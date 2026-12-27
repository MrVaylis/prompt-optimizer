import { defineConfig } from '@playwright/test'

// The test itself starts the production workspace routes and serves the built Web bundle.
// The optional executable path lets system Chromium run in an offline CI environment.
export default defineConfig({
  testDir: './tests/e2e/regression',
  testMatch: 'server-workspaces.spec.ts',
  workers: 1,
  retries: 0,
  reporter: 'list',
  expect: { timeout: 12000 },
  use: {
    browserName: 'chromium',
    actionTimeout: 10000,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
})
