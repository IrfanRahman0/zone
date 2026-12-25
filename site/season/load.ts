import type { Engine } from "../engine/client.ts";
import { SeasonPlayer } from "./player.ts";
import { buildTimeline, type Timeline } from "./timeline.ts";

export type Season = { number: number; timeline: Timeline; player: SeasonPlayer };

export const seed = 1, seasons = 10_000; // the season on screen is always one of the 10,000 behind the odds
export const animationsOff = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const anySeason = () => Math.floor(Math.random() * seasons);
export const newPlayer = (timeline: Timeline) => new SeasonPlayer(timeline.rounds, animationsOff);

export async function loadSeason(engine: Engine, lines: string, number: number, teamCount: number): Promise<Season> {
  const timeline = buildTimeline(await engine.ask("replay", lines, seed, number), teamCount);
  return { number, timeline, player: newPlayer(timeline) };
}
