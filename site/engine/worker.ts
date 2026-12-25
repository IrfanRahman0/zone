// Runs the C++ engine on its own thread, so a long simulation never freezes the page.
import type { MainModule, Simulator } from "../../build-browser/engine.js";
import type { Reply, Request } from "./messages.ts";

async function loadText(address: string): Promise<string> {
  const response = await fetch(address);
  if (!response.ok) throw new Error(`Could not load ${address}`);
  return response.text();
}

async function load(): Promise<Simulator> {
  // Emscripten made this file, so it is loaded as it is instead of being bundled again.
  const address = new URL("/engine/engine.js", location.origin).href;
  const { default: createEngine } = (await import(/* turbopackIgnore: true */ address)) as { default: () => Promise<MainModule> };
  const [engine, strengths] = await Promise.all([createEngine(), loadText("/engine/strengths.csv")]);
  return engine.loadStrengths(strengths);
}

const loading = load();
const send = (reply: Reply) => postMessage(reply);

addEventListener("message", async ({ data: { id, name, args } }: MessageEvent<Request>) => {
  try {
    const league = await loading;
    const run = league[name] as (...args: unknown[]) => unknown;
    send({ id, value: run.apply(league, args) });
  } catch (error) {
    send({ id, error: error instanceof Error ? error.message : String(error) });
  }
});
