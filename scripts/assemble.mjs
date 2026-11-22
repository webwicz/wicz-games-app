// Builds every game in games.json (already cloned into games/<slug> by checkout-games.sh) into www/<slug>/,
// adds the launcher and shared scripts, and refuses to produce a bundle that would leave the app.
// Usage: node scripts/assemble.mjs [--skip-install]
// Never ships a partial app: any game that fails to build fails the whole run.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const www = join(root, "www");
const games = JSON.parse(readFileSync(join(root, "games.json"), "utf8"));
const allow = JSON.parse(readFileSync(join(root, "scripts/link-allowlist.json"), "utf8")).allow ?? [];
const skipInstall = process.argv.includes("--skip-install");
const MAX_BYTES = 60 * 1024 * 1024;

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: "inherit", ...opts });
const git = (dir, ...args) => {
  try {
    return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "unknown";
  }
};
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const sizeOf = (dir) => walk(dir).reduce((n, f) => n + statSync(f).size, 0);
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

// Every game links to the others as local pages. Always /<slug>/index.html: Capacitor serves the ROOT
// index.html for any path without a file extension, so /<slug>/ would land on the launcher.
const linkEnv = Object.fromEntries(["museum", "shark", "farm", "sand"].map((s) => [`VITE_LINK_${s.toUpperCase()}`, `/${s}/index.html`]));

rmSync(www, { recursive: true, force: true });
mkdirSync(www, { recursive: true });

const shas = {};
for (const { slug } of games) {
  if (!/^[a-z][a-z0-9-]*$/.test(slug) || slug === "_shared" || slug === "pics") throw new Error(`bad slug "${slug}"`);
  const src = join(root, "games", slug);
  if (!existsSync(join(src, "package.json"))) throw new Error(`games/${slug} is missing: run scripts/checkout-games.sh first`);
  console.log(`\n=== ${slug}`);
  if (!skipInstall) run("npm", ["ci", "--no-audit", "--no-fund"], { cwd: src });
  run("npx", ["vite", "build", `--base=/${slug}/`, "--outDir", join(www, slug), "--emptyOutDir"], {
    cwd: src,
    env: { ...process.env, VITE_NATIVE: "1", ...linkEnv },
  });
  shas[slug] = git(src, "rev-parse", "HEAD");

  // Web-only files: service worker, Cloudflare headers, PWA manifest.
  for (const f of readdirSync(join(www, slug))) {
    if (/^(_headers|sw\.js|registerSW\.js|manifest\.webmanifest)$|^workbox-.*\.js$/.test(f)) rmSync(join(www, slug, f));
  }
  const indexPath = join(www, slug, "index.html");
  let html = readFileSync(indexPath, "utf8")
    .replace(/\s*<link[^>]+rel=["']manifest["'][^>]*>/gi, "")
    .replace(/\s*<script[^>]+registerSW\.js[^>]*><\/script>/gi, "");
  const inject = ['<script src="/_shared/debug-overlay.js"></script>'];
  if (existsSync(join(root, "shared/save-mirror.js"))) inject.unshift('<script src="/_shared/save-mirror.js"></script>');
  const at = html.search(/<script\b/i);
  if (at < 0) throw new Error(`${slug}/index.html has no <script>`);
  html = html.slice(0, at) + inject.join("\n  ") + "\n  " + html.slice(at);
  writeFileSync(indexPath, html);
}

cpSync(join(root, "launcher"), www, { recursive: true });
cpSync(join(root, "shared"), join(www, "_shared"), { recursive: true });
writeFileSync(join(www, "games.json"), JSON.stringify(games.map(({ slug, title }) => ({ slug, title }))));
writeFileSync(
  join(www, "_shared/build-info.json"),
  JSON.stringify({ build_number: process.env.BUILD_NUMBER ?? process.env.BUILD_NUMBER_HINT ?? "dev", app_sha: git(root, "rev-parse", "HEAD"), games: shas }, null, 2),
);

// LINK GUARD. Inside the app, a web link opens Safari and the Cloudflare Access login.
// Only flag navigation targets: bundled libraries carry plenty of harmless https:// strings.
const NAV = [
  /\bhref\s*=\s*["'`](https?:[^"'`\s]*)/gi,
  /\blocation(?:\.href)?\s*=\s*["'`](https?:[^"'`\s]*)/gi,
  /\blocation\.(?:assign|replace)\(\s*["'`](https?:[^"'`\s]*)/gi,
  /\bwindow\.open\(\s*["'`](https?:[^"'`\s]*)/gi,
];
const TEXT = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".webmanifest", ".txt", ".xml"]);
const problems = [];
for (const file of walk(www).filter((f) => TEXT.has(extname(f)))) {
  const text = readFileSync(file, "utf8");
  const rel = relative(www, file);
  if (text.includes("ciunowicz.com")) problems.push(`${rel}: contains "ciunowicz.com"`);
  for (const re of NAV) {
    for (const [, url] of text.matchAll(re)) {
      if (!allow.some((a) => url.startsWith(a.prefix))) problems.push(`${rel}: navigates to ${url}`);
    }
  }
}

console.log("\n=== sizes");
for (const { slug } of games) console.log(`${slug.padEnd(8)} ${mb(sizeOf(join(www, slug)))}  ${shas[slug].slice(0, 7)}`);
const total = sizeOf(www);
console.log(`total    ${mb(total)}`);
if (total > MAX_BYTES) problems.push(`www/ is ${mb(total)}, over the ${mb(MAX_BYTES)} limit`);

if (problems.length) {
  for (const p of problems) console.error(`::error::${p}`);
  process.exit(1);
}
console.log("\nlink guard: ok");
