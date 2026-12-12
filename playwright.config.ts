import { defineConfig, devices, type Project } from '@playwright/test';

/** Not Vite's default preview port, which other local projects often occupy. */
const PORT = Number(process.env.E2E_PORT ?? 4791);
const baseURL = `http://localhost:${PORT}`;

const projects: Project[] = [
  { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'desktop-webkit', use: { ...devices['Desktop Safari'] } },
  { name: 'tablet-webkit', use: { ...devices['iPad Pro 11'] } },
  { name: 'phone-webkit', use: { ...devices['iPhone 17'] } },
  { name: 'phone-chromium', use: { ...devices['Pixel 9'] } },
];

if (process.env.CAPTURE_PREVIEWS) {
  projects.push({
    name: 'previews',
    testMatch: /previews\.capture\.ts$/,
    use: { ...devices['Desktop Chrome'], viewport: { width: 1200, height: 630 } },
  });
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 180_000,
  },
  projects,
});
