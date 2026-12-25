import type { Places } from "../../build-browser/engine.js";
import type { Timeline } from "./timeline.ts";

export const nth = (n: number) => `${n}${n > 3 && n < 21 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : word.endsWith("s") ? "es" : "s"}`;
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]);

const settled = 10; // by this round the table means something, so climbs are measured from here

// What happened in a season, in a few sentences.
export function storyOf({ rounds, places, standings }: Timeline, names: string[], { relegated }: Places): string[] {
  const final = standings[rounds], table = names.map((_, team) => team).sort((a, b) => places[rounds][a] - places[rounds][b]);
  const called = (place: number) => names[table[place]], points = (place: number) => final[table[place]].points;
  const gap = points(0) - points(1), start = Math.min(settled, rounds);

  let run = { team: 0, length: 0 }, climb = { team: 0, from: 0, to: 0 };
  names.forEach((_, team) => {
    for (const standing of standings) if (standing[team].streak > run.length) run = { team, length: standing[team].streak };
    const from = places[start][team], to = places[rounds][team];
    if (from - to > climb.from - climb.to) climb = { team, from, to };
  });

  const story = [
    `${called(0)} win the league`,
    `They finish with ${count(points(0), "point")}`,
    gap ? `${called(1)} finish ${count(gap, "point")} behind` : `${called(1)} lose it on tiebreakers`,
  ];
  if (run.length > 1) story.push(`${names[run.team]} win ${run.length} in a row, the longest run of the season`);
  if (climb.from > climb.to) story.push(`${names[climb.team]} climb from ${nth(climb.from + 1)} after round ${start} to ${nth(climb.to + 1)}`);
  if (relegated) story.push(`${list(table.slice(-relegated).map((team) => names[team]))} ${relegated === 1 ? "goes" : "go"} down`);
  return story;
}

// One team's season. Places count from 1, and the lists start with round 1.
export function seasonOf({ rounds, places, standings, results }: Timeline, names: string[], team: number) {
  const line = places.slice(1).map((place) => place[team] + 1);
  const matches = results.slice(1).map((result) => {
    const { opponent, home, us, them } = result[team];
    const outcome = us > them ? "won" : us < them ? "lost" : "drawn";
    return { outcome, text: `${{ won: "beat", lost: "lost to", drawn: "drew with" }[outcome]} ${names[opponent]} ${us}-${them} ${home ? "at home" : "away"}` } as const;
  });
  const total = (outcome: "won" | "lost" | "drawn") => matches.filter((match) => match.outcome === outcome).length;
  return {
    line, matches, best: Math.min(...line), worst: Math.max(...line), final: line[rounds - 1], points: standings[rounds][team].points,
    record: `${count(total("won"), "win")}, ${count(total("drawn"), "draw")}, ${count(total("lost"), "loss")}`,
  };
}
