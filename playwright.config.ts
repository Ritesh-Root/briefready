import { defineConfig, devices } from "@playwright/test";

const localUrl = "http://127.0.0.1:4173";
const externalUrl = process.env.BRIEFREADY_E2E_URL;
const recordDemo = process.env.BRIEFREADY_RECORD_DEMO === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  workers: 2,
  use: {
    baseURL: externalUrl || localUrl,
    permissions: ["clipboard-read", "clipboard-write"],
    trace: "retain-on-failure",
    launchOptions: {
      executablePath: process.env.BRIEFREADY_CHROMIUM_PATH,
    },
  },
  webServer: externalUrl ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 --port 4173",
    url: localUrl,
    timeout: 30_000,
  },
  projects: recordDemo ? [
    {
      name: "demo",
      testMatch: "demo.spec.ts",
      use: { ...devices["Desktop Chrome"] },
    },
  ] : [
    {
      name: "desktop",
      testMatch: "workspace.spec.ts",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile",
      testMatch: "workspace.spec.ts",
      use: { ...devices["Pixel 7"] },
    },
  ],
});
