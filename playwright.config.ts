import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";

const baseURL = "http://127.0.0.1:3187";
const database = resolve("test-results", "browser.sqlite");
process.env.WISH_TEST_DB = database;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: { baseURL, trace: "retain-on-failure" },
  timeout: 45000,
  workers: 2,
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3187",
    url: baseURL,
    env: {
      SITE_URL: baseURL,
      DATABASE_PATH: database,
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
    },
    reuseExistingServer: false,
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
});
