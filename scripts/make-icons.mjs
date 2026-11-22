// Deterministic app icon and splash from the launcher pictures (launcher/pics/*.svg), using the
// exactly pinned sharp. CI re-runs this and fails if any committed file changes.
//   ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png   1024x1024, RGB, no alpha
//   ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732*.png   solid colour, icon centred
// Usage: node scripts/make-icons.mjs
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const BG = { r: 0x1a, g: 0x1c, b: 0x2c }; // matches capacitor.config.json ios.backgroundColor
const TILE = { r: 0x2b, g: 0x2e, b: 0x48 };
const PICS = ["museum", "shark", "farm", "sand"]; // 2x2 grid, reading order
const assets = join(root, "ios/App/App/Assets.xcassets");

// No timestamps or other metadata, fixed compression: same input, same bytes.
const png = (img) => img.removeAlpha().png({ compressionLevel: 9, adaptiveFiltering: false, palette: false }).toBuffer();

async function icon() {
  const size = 1024, pad = 72, gap = 40;
  const cell = (size - 2 * pad - gap) / 2; // 436
  const inner = Math.round(cell * 0.86);
  const layers = [];
  for (const [i, name] of PICS.entries()) {
    const x = pad + (i % 2) * (cell + gap), y = pad + Math.floor(i / 2) * (cell + gap);
    const tile = await sharp({ create: { width: cell, height: cell, channels: 3, background: TILE } }).png().toBuffer();
    const pic = await sharp(readFileSync(join(root, "launcher/pics", `${name}.svg`)), { density: 300 })
      .resize(inner, inner, { fit: "contain", background: { ...TILE, alpha: 1 }, kernel: "lanczos3" })
      .flatten({ background: TILE })
      .png()
      .toBuffer();
    const off = Math.round((cell - inner) / 2);
    layers.push({ input: tile, left: x, top: y }, { input: pic, left: x + off, top: y + off });
  }
  return png(sharp({ create: { width: size, height: size, channels: 3, background: BG } }).composite(layers));
}

const appIcon = await icon();
writeFileSync(join(assets, "AppIcon.appiconset/AppIcon-512@2x.png"), appIcon);

const S = 2732, I = 640;
const small = await sharp(appIcon).resize(I, I, { kernel: "lanczos3" }).png().toBuffer();
const splash = await png(sharp({ create: { width: S, height: S, channels: 3, background: BG } }).composite([{ input: small, left: (S - I) / 2, top: (S - I) / 2 }]));
for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) writeFileSync(join(assets, "Splash.imageset", f), splash);
console.log("wrote AppIcon-512@2x.png (1024², RGB) and 3 splash images (2732²)");
