// Every game must start from the launcher with the network blocked, stay on its own local page,
// and log no errors. WebKit on Linux is not iOS WKWebView: this is a smoke test, not proof.
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const games = JSON.parse(readFileSync(new URL("../www/games.json", import.meta.url), "utf8"));
const LOCAL = "http://127.0.0.1:4173";

async function offline(page) {
  const external = [];
  const errors = [];
  await page.context().route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(LOCAL + "/") || url.startsWith("data:") || url.startsWith("blob:")) return route.continue();
    external.push(url);
    return route.abort();
  });
  page.on("console", (m) => m.type() === "error" && errors.push(`console: ${m.text()}`));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("response", (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  return { external, errors };
}

test("launcher shows one picture button per game", async ({ page }) => {
  const seen = await offline(page);
  await page.goto("/index.html");
  await expect(page.locator("#games a")).toHaveCount(games.length);
  for (const { slug } of games) await expect(page.locator(`#games a[data-slug="${slug}"]`)).toHaveAttribute("href", `/${slug}/index.html`);
  expect(seen.errors).toEqual([]);
  expect(seen.external).toEqual([]);
});

test("a path without a file extension lands on the launcher, like Capacitor", async ({ page }) => {
  await page.goto(`/${games[0].slug}/`);
  await expect(page.locator("#games")).toBeAttached();
});

for (const { slug } of games) {
  test(`${slug}: starts from the launcher, offline, with no errors`, async ({ page }) => {
    const seen = await offline(page);
    await page.goto("/index.html");
    await page.locator(`#games a[data-slug="${slug}"]`).click();
    await page.waitForURL((u) => u.pathname === `/${slug}/index.html`);
    const canvas = page.locator("canvas").first();
    await expect(canvas).toBeVisible({ timeout: 20_000 });
    const box = await canvas.boundingBox();
    expect(box.width).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(0);
    await page.waitForTimeout(1500); // let the first scene run
    expect(new URL(page.url()).pathname).toBe(`/${slug}/index.html`);
    expect(seen.errors).toEqual([]);
    expect(seen.external).toEqual([]);
  });
}

test("triple tap in the top-left corner opens the debug overlay with the build info", async ({ page }) => {
  await page.goto("/index.html");
  for (let i = 0; i < 3; i++) await page.mouse.click(20, 20);
  const overlay = page.locator("#wicz-debug textarea");
  await expect(overlay).toBeVisible();
  await expect(overlay).toHaveValue(new RegExp(`games: .*${games[0].slug}@[0-9a-f]{7}`));
});
