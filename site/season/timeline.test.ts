import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline } from "./timeline.ts";

const played = [{
  matches: [{ match: { home: 1, away: 0, round: 1 }, homeGoals: 2, awayGoals: 1 }],
  table: [{ team: 1, points: 3, goalDifference: 1, streak: 1 }, { team: 0, points: 0, goalDifference: -1, streak: -1 }],
}];

test("every team can be looked up in every round", () => {
  const { rounds, places, standings, results, matches } = buildTimeline(played, 2);
  assert.equal(rounds, 1);
  assert.deepEqual(matches, [[], played[0].matches]);
  assert.deepEqual(places, [[0, 1], [1, 0]]);
  assert.deepEqual(standings.map((round) => round.map((s) => s.points)), [[0, 0], [0, 3]]);
  assert.deepEqual(results[1][0], { opponent: 1, home: false, us: 1, them: 2 });
  assert.deepEqual(results[1][1], { opponent: 0, home: true, us: 2, them: 1 });
});
