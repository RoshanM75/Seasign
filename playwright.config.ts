import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
const baseURL = 'http://127.0.0.1:3117'
export default defineConfig({
  testDir: './tests',
  testMatch: /.*\.spec\.ts/,
  workers: 1,
  timeout: 60000,
  use: {
    baseURL,
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 940 },
    launchOptions: {
      executablePath:
        process.env.CHROMIUM_PATH ||
        (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
      args: ['--disable-webgl'],
    },
  },
  webServer: {
    command: 'npm run demo -- -p 3117',
    url: baseURL,
    env: {
      SEASIGN_DATA: join(process.cwd(), '.data', 'e2e-' + Date.now()),
      XDG_CACHE_HOME: join(process.cwd(), '.data', 'cache'),
    },
  },
})
