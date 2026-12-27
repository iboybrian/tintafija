import { defineConfig, devices } from '@playwright/test'

process.loadEnvFile()

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:5173', locale: 'es-GT', screenshot: 'only-on-failure' },
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5173', reuseExistingServer: true },
  projects: [
    { name: 'datos', testMatch: 'datos/*.spec.ts' },
    {
      name: 'movil',
      testMatch: 'movil/*.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 }, hasTouch: true },
    },
  ],
})
