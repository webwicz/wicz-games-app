// Offline smoke test against www/ served by scripts/cap-serve.mjs (Capacitor router emulation).
// CI runs WebKit (closest to iOS WKWebView, but still not iOS). PW_BROWSER=chromium for a quick local run;
// PW_EXECUTABLE points at a preinstalled browser if the bundled one isn't installed.
import { defineConfig } from "@playwright/test";

const browserName = process.env.PW_BROWSER ?? "webkit";
export default defineConfig({
  testDir: "tests",
  timeout: 60_000,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    browserName,
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 1180, height: 820 }, // iPad Air landscape
    hasTouch: true,
    trace: "off",
    launchOptions: process.env.PW_EXECUTABLE ? { executablePath: process.env.PW_EXECUTABLE } : {},
  },
  webServer: { command: "node scripts/cap-serve.mjs 4173", url: "http://127.0.0.1:4173/games.json", reuseExistingServer: !process.env.CI },
});
