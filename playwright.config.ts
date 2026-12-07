import fs from 'node:fs';
import path from 'node:path';
import { chromium, defineConfig, devices } from '@playwright/test';

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000';

function resolveChromiumExecutablePath(): string | undefined {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }

  try {
    const defaultPath = chromium.executablePath();
    if (defaultPath && fs.existsSync(defaultPath)) {
      return undefined;
    }
  } catch {
    // Fallback to scanning local browser cache
  }

  const browsersRoot =
    process.env.PLAYWRIGHT_BROWSERS_PATH || '/ms-playwright';
  if (!fs.existsSync(browsersRoot)) return undefined;

  const entries = fs.readdirSync(browsersRoot);
  const headlessShellDir = entries
    .filter((name) => name.startsWith('chromium_headless_shell-'))
    .sort()
    .pop();
  if (headlessShellDir) {
    const candidate = path.join(
      browsersRoot,
      headlessShellDir,
      'chrome-headless-shell-linux64',
      'chrome-headless-shell'
    );
    if (fs.existsSync(candidate)) return candidate;
  }

  const chromiumDir = entries
    .filter((name) => name.startsWith('chromium-'))
    .sort()
    .pop();
  if (chromiumDir) {
    const candidate = path.join(
      browsersRoot,
      chromiumDir,
      'chrome-linux',
      'chrome'
    );
    if (fs.existsSync(candidate)) return candidate;
  }

  return undefined;
}

const executablePath = resolveChromiumExecutablePath();

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'list',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}-{projectName}{ext}',
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.03,
      animations: 'disabled',
    },
  },
  use: {
    baseURL,
    trace: 'on-first-retry',
    launchOptions: executablePath
      ? {
          executablePath,
          args: ['--no-sandbox', '--disable-setuid-sandbox'],
        }
      : undefined,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60000,
  },
});
