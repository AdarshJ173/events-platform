import { defineConfig, devices } from "@playwright/test";

const port = 3210;

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  workers: 4,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${port}`,
    trace: "retain-on-failure",
    timezoneId: "America/New_York", // Far from the events' zone, on purpose.
  },
  projects: [
    { name: "setup", testMatch: "auth.setup.ts" },
    {
      name: "chromium",
      testMatch: "*.spec.ts",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], timezoneId: "America/New_York" },
    },
  ],
  webServer: {
    // A production build on its own freshly seeded database.
    command: "node tests/e2e/start-server.mjs",
    url: `http://localhost:${port}/events`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      PORT: String(port),
      DATABASE_URL: "file:./.tmp/e2e/events.db",
      UPLOAD_DIR: "./.tmp/e2e/uploads",
      COOKIE_SECURE: "false",
    },
  },
});
