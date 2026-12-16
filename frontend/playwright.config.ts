import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.FINCORE_WEB_URL || "http://127.0.0.1:8184",
    channel: process.env.FINCORE_BROWSER_CHANNEL || "msedge",
    headless: true,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [
    { name: "escritorio", use: { viewport: { width: 1440, height: 980 } } },
    {
      name: "movil",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
