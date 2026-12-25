// Serves the finished site from out/ on this PC, so the browser tests check exactly what visitors get.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../out/", import.meta.url)), port = 3100;
const types: Record<string, string> = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm",
  ".svg": "image/svg+xml", ".png": "image/png", ".csv": "text/csv", ".woff2": "font/woff2",
};

createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const path = join(root, normalize(decodeURIComponent(pathname === "/" ? "/index.html" : pathname)));
    if (!path.startsWith(root)) throw new Error("outside the site");
    const content = await readFile(path);
    response.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" }).end(content);
  } catch {
    response.writeHead(404).end("Not found");
  }
}).listen(port, "127.0.0.1", () => console.log(`Open http://localhost:${port}`));
