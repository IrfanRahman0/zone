import assert from "node:assert/strict";
import { test } from "node:test";
import { passing } from "./passing.ts";

test("even if every team had 114 points, no player would hide the name behind them", () => {
  const teams = Array.from({ length: 20 }, (_, team) => team), standings = [teams.map(() => ({ points: 114, streak: 0 }))];
  for (const [width, height] of [[332, 580], [362, 580], [720, 580], [353, 630], [592, 630], [1075, 780]]) {
    const [, moving] = passing.draw({ round: 0, progress: 1, time: 0, places: [teams], standings, matches: [], codes: teams.map(() => "ABC"), selected: 0, width, height });
    const men = [...moving.matchAll(/translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\).*?class="tag" d="M([\d.]+) ([\d.]+)h([\d.]+)v([\d.]+)/g)].map((found) => found.slice(1).map(Number));
    assert.equal(men.length, 20);
    men.forEach(([, , , left, top, wide, tall], i) => {
      for (const [x, y, u] of men.slice(i + 1))
        assert.ok(x + u < left || x - u > left + wide || y - 4.05 * u >= top + tall - 0.5 || y < top, `team ${i} is hidden at ${width}x${height}`);
    });
  }
});
