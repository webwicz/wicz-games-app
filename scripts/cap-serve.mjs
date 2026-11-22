// Static server for tests that behaves like Capacitor's iOS router (no dependencies):
//   - a path WITH a file extension serves that file from www/, or 404
//   - a path WITHOUT an extension serves the ROOT www/index.html (the launcher)
// So a wrong link such as /sand/ lands on the launcher here too, and the tests catch it.
// Usage: node scripts/cap-serve.mjs [port]   (default 4173)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const www = resolve(import.meta.dirname, "..", "www");
const port = Number(process.argv[2] ?? process.env.PORT ?? 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

createServer(async (req, res) => {
  let path;
  try {
    path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  const file = extname(path) ? normalize(join(www, path)) : join(www, "index.html");
  if (file !== www && !file.startsWith(www + sep)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () => console.log(`cap-serve: www/ on http://127.0.0.1:${port}`));
