import { tmpdir } from "node:os";
import { join } from "node:path";

import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.PORT || 5050);
const baseURL = `http://127.0.0.1:${PORT}`;

// CI writes artifacts to a stable folder so they can be uploaded. Local runs
// use a fresh OS temp folder per invocation so stale results never interfere
// with a new run.
const outputDir =
  process.env.PLAYWRIGHT_OUTPUT_DIR ||
  (process.env.CI
    ? "test-results"
    : join(tmpdir(), `coffee-shop-playwright-${process.pid}-${Date.now()}`));

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  reporter: [["list"]],
  use: {
    baseURL,
    trace: process.env.CI ? "on-first-retry" : "off",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
  ],
  webServer: {
    command: "node tests/support/static-server.mjs",
    url: `${baseURL}/index.html`,
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
    env: {
      PORT: String(PORT),
      HOST: "127.0.0.1",
    },
  },
});
