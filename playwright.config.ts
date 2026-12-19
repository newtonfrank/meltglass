import { defineConfig } from '@playwright/test';

const port = 5199;

export default defineConfig({
  testDir: 'e2e',
  workers: 2,
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  reporter: 'list',
  use: { channel: 'chrome', baseURL: `http://localhost:${port}`, viewport: { width: 800, height: 600 } },
  webServer: {
    command: `node_modules/.bin/vite --config e2e/vite.config.ts --port ${port} --strictPort`,
    url: `http://localhost:${port}/engine.html`,
    reuseExistingServer: false,
  },
});
