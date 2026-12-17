import { defineConfig } from "@playwright/test";
export default defineConfig({
  workers: 1,
  timeout: 35000,
  use: {
    channel: "chrome",
    // Existing page tests represent returning General users. suites.spec.ts starts fresh.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:4174",
          localStorage: [
            {
              name: "omniverto.suites.v1",
              value: JSON.stringify({ active: "general", saved: [] }),
            },
          ],
        },
      ],
    },
    baseURL: "http://127.0.0.1:4174",
    acceptDownloads: true,
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4174 --strictPort",
    url: "http://127.0.0.1:4174",
    reuseExistingServer: true,
  },
});
