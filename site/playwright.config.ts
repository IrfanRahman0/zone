import { defineConfig, devices } from "@playwright/test";

const channel = "msedge"; // Edge is already on Windows and on GitHub's computers

export default defineConfig({
  testDir: "tests",
  expect: { timeout: 10_000 }, // GitHub's computers are slower than most
  workers: process.env.CI ? 2 : undefined,
  use: { baseURL: "http://localhost:3100" },
  projects: [
    { name: "desktop", use: { channel, viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"], channel } },
    // GitHub also runs the browser engine that iPhones use.
    ...(process.env.CI ? [{ name: "iphone", use: devices["iPhone 15"] }] : []),
  ],
  webServer: { command: "npm run build && node scripts/serve.ts", url: "http://localhost:3100", timeout: 120_000 },
});
