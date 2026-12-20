import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_COMMENTARY_PORT ?? 3102);

export default defineConfig({
  testDir: "e2e/commentary",
  testIgnore: existsSync("../../data/corpus/bibles/rv1909.json") ? [] : ["**/*"],
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  webServer: {
    command: `npx next start -p ${port}`,
    url: `http://localhost:${port}/es`,
    reuseExistingServer: !process.env.CI,
    env: {
      ...process.env,
      NEXT_DIST_DIR: ".next-commentary",
      EXTRA_BIBLES_MANIFEST: resolve("e2e/fixtures/commentary/bibles.json"),
      LEAN_BUILD: "1",
      AI_PROVIDER: process.env.AI_PROVIDER ?? "fake",
      AI_STORE: process.env.AI_STORE ?? "memory",
    },
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
