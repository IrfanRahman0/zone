// Puts the compiled C++ engine where the site can serve it, with the team strengths it works out.
// The match results themselves stay out of the site.
import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";

const project = new URL("../../", import.meta.url), site = new URL("../public/engine/", import.meta.url);
const built = new URL("build-browser/engine.js", project);

try {
  await access(built);
} catch {
  console.error("The browser engine is missing. Build it first: cmake --build build-browser");
  process.exit(1);
}
const { default: createEngine } = (await import(built.href)) as typeof import("../../build-browser/engine.js");
const [current, previous, championship] = await Promise.all(
  ["premier-league-2026-27", "premier-league-2025-26", "championship-2025-26"].map((name) => readFile(new URL(`data/${name}.csv`, project), "utf8")),
);
const league = (await createEngine()).loadLeague(current, previous, championship);

await mkdir(site, { recursive: true });
await writeFile(new URL("strengths.csv", site), league.strengths());
await Promise.all(["engine.js", "engine.wasm"].map((name) => copyFile(new URL(`build-browser/${name}`, project), new URL(name, site))));
