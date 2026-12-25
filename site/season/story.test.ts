import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import createEngine from "../../build-browser/engine.js";
import { nth, seasonOf, storyOf } from "./story.ts";
import { buildTimeline } from "./timeline.ts";

const read = (name: string) => readFileSync(new URL(`../../data/${name}.csv`, import.meta.url), "utf8");
const league = (await createEngine()).loadLeague(read("premier-league-2026-27"), read("premier-league-2025-26"), read("championship-2025-26"));
const names = league.teams().map((team) => team.name), places = league.places("");
const none = { championsLeague: 1, europaLeague: 0, conferenceLeague: 0, relegated: 0 };

test("places are written the way people say them", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 20, 21, 22, 38].map(nth), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "20th", "21st", "22nd", "38th"]);
});

test("the story and each team's record agree with the final table, in 50 real seasons", () => {
  for (let season = 0; season < 50; ++season) {
    const played = league.replay("", 1, season), table = played.at(-1)!.table, timeline = buildTimeline(played, names.length);
    const story = storyOf(timeline, names, places);
    assert.equal(story[0], `${names[table[0].team]} win the league`);
    assert.ok(story[1].includes(` ${table[0].points} points`));
    assert.equal(story.at(-1), `${names[table[17].team]}, ${names[table[18].team]} and ${names[table[19].team]} go down`);
    const longest = Math.max(...played.flatMap((round) => round.table.map((row) => row.streak)));
    assert.ok(story.some((line) => line.includes(`win ${longest} in a row`)));
    table.forEach((row, place) => {
      const { final, points, record, best, worst } = seasonOf(timeline, names, row.team);
      const [won, drawn, lost] = record.match(/\d+/g)!.map(Number);
      assert.deepEqual([final, points, won * 3 + drawn, won + drawn + lost], [place + 1, row.points, row.points, 38]);
      assert.ok(best <= final && final <= worst);
    });
  }
});

test("a season with no runs, climbs or relegation leaves those lines out", () => {
  const row = (team: number, points: number) => ({ team, points, goalDifference: 0, streak: 0 });
  const match = { match: { home: 0, away: 1, round: 1 }, homeGoals: 1, awayGoals: 1 };
  const timeline = buildTimeline([{ matches: [match], table: [row(0, 1), row(1, 1)] }], 2);
  assert.deepEqual(storyOf(timeline, ["Reds", "Blues"], none), ["Reds win the league", "They finish with 1 point", "Blues lose it on tiebreakers"]);
  assert.equal(seasonOf(timeline, ["Reds", "Blues"], 1).record, "0 wins, 1 draw, 0 losses");
  assert.equal(seasonOf(timeline, ["Reds", "Blues"], 1).matches[0].text, "drew with Reds 1-1 away");
});
