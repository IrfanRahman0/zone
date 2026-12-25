import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import createEngine from "../../build-browser/engine.js";
import { add, fill, kinds, linesOf, type Change, type Values } from "./changes.ts";
import { chance, goalsFor } from "./odds.ts";

const read = (name: string) => readFileSync(new URL(`../../data/${name}.csv`, import.meta.url), "utf8");
const league = (await createEngine()).loadLeague(read("premier-league-2026-27"), read("premier-league-2025-26"), read("championship-2025-26"));
const names = league.teams().map((team) => team.name);
const about = { team: names[0], others: names.slice(1), rounds: 38 };
const write = (name: string, chosen: Values = {}) => {
  const kind = kinds.find((k) => k.name === name)!;
  return kind.write(fill(kind.fields(about), chosen), about);
};
const change = (written: ReturnType<typeof write>, id = 0): Change => ({ id, team: 0, on: true, ...written });
const points = (lines: string) => league.odds(lines, 2000, 1)[0].averagePoints;

test("the engine accepts every kind of change, at both ends of every slider", () => {
  for (const kind of kinds) {
    const fields = kind.fields(about);
    for (const end of ["min", "max"] as const) {
      const chosen = Object.fromEntries(fields.flatMap((field) => ("options" in field ? [] : [[field.name, String(field[end])]])));
      league.odds(kind.write(fill(fields, chosen), about).line, 1, 1);
    }
  }
});

test("better and worse mean the same thing for attack and defense", () => {
  const usual = points("");
  for (const part of ["attack", "defense"]) {
    assert.ok(points(write("Strength", { part, size: "30" }).line) > usual, part);
    assert.ok(points(write("Strength", { part, size: "-30" }).line) < usual, part);
    assert.ok(points(write("Injury", { part, size: "50", from: "38", to: "1" }).line) < usual, part);
  }
});

test("a set result is the right way round, home and away", () => {
  for (const side of ["home", "away"]) {
    const { line } = write("Result", { side, other: names[3], ours: "4", theirs: "2" });
    const match = league.replay(line, 1, 0).flatMap((round) => round.matches)
      .find(({ match: { home, away } }) => (side === "home" ? home === 0 && away === 3 : home === 3 && away === 0))!;
    assert.deepEqual([match.homeGoals, match.awayGoals], side === "home" ? [4, 2] : [2, 4]);
  }
});

test("a second result for the same match replaces the first, and other changes add up", () => {
  const first = change(write("Result", { ours: "1" }), 1), second = change(write("Result", { ours: "5" }), 2);
  assert.deepEqual(add([first], second), [second]);
  const away = change(write("Result", { side: "away" }), 3);
  assert.deepEqual(add([first], away), [first, away]);
  const injury = change(write("Injury"), 4);
  assert.deepEqual(add([injury], { ...injury, id: 5 }).length, 2);
});

test("changes that are switched off are not sent to the engine", () => {
  const injury = change(write("Injury"), 1);
  assert.equal(linesOf([injury, { ...injury, on: false }]), injury.line);
});

test("a choice that no longer fits goes back to a sensible one", () => {
  const fields = kinds.find((kind) => kind.name === "Result")!.fields(about);
  assert.equal(fill(fields, { other: names[0], ours: "3" }).other, names[1]);
  assert.equal(fill(fields, { other: names[0], ours: "3" }).ours, "3");
});

test("the chances for a goal cover the right places", () => {
  const [title, top, down] = goalsFor(league.places(""), 20);
  assert.deepEqual([title.first, title.last, top.first, top.last, down.first, down.last], [1, 1, 1, 5, 18, 20]);
  const outcomes = league.odds("", 500, 1);
  const total = (goal: typeof title) => outcomes.reduce((sum, outcome) => sum + chance(outcome, goal), 0);
  assert.ok(Math.abs(total(title) - 1) < 1e-9 && Math.abs(total(top) - 5) < 1e-9 && Math.abs(total(down) - 3) < 1e-9);
});
