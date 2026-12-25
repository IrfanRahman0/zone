// Checks that the browser engine gives the same answers as the PC program.
// Run with: node --test browser/engine.test.ts
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import createEngine from "../build-browser/engine.js";

const root = new URL("../", import.meta.url);
const read = (name: string) => readFileSync(new URL(name, root), "utf8");
const engine = await createEngine();
const league = engine.loadLeague(
  read("data/premier-league-2026-27.csv"),
  read("data/premier-league-2025-26.csv"),
  read("data/championship-2025-26.csv"),
);
const teams = league.teams();
const changes = "injury, Arsenal, 20, 27, attack, 0.85\nrest, Arsenal, 10, 16, 2\n";

test("loads the league", () => {
  assert.equal(teams.length, 20);
  assert.equal(teams[0].name, "Arsenal");
  assert.equal(league.schedule().length, 380);
});

test("gives the same odds as the PC program, before and after changes", () => {
  writeFileSync(new URL("build/test-changes.txt", root), changes);
  const before = league.odds("", 10000, 1);
  const after = league.odds(changes, 10000, 1);
  const printed = execFileSync(fileURLToPath(new URL(`build/season-sim${process.platform === "win32" ? ".exe" : ""}`, root)), ["--changes", "build/test-changes.txt"], {
    cwd: root,
    encoding: "utf8",
  });
  for (const [i, team] of teams.entries()) {
    const line = printed.split(/\r?\n/).find((l) => l.startsWith(team.name + " "));
    assert.ok(line, team.name);
    const numbers = line.slice(team.name.length).match(/\d+\.\d/g)!.slice(0, 4).map(Number);
    const exact = [before[i].averagePoints, after[i].averagePoints, 100 * before[i].positionOdds[0], 100 * after[i].positionOdds[0]];
    // The PC program prints one decimal. C++ and TypeScript round a number like 3.25 differently, so compare with the exact one.
    for (const [k, value] of exact.entries()) assert.ok(Math.abs(numbers[k] - value) < 0.050001, `${team.name}: ${numbers[k]} is not ${value}`);
  }
});

test("finds the matches that matter", () => {
  const top = league.matters("", 2000, 1, 0, 1, 1)[0];
  assert.ok(top.match.home === 0 || top.match.away === 0);
  assert.ok(Math.abs(top.homeWin - top.awayWin) > 0.05);
});

test("replays one of the seasons that the odds count", () => {
  const rounds = league.replay("", 1, 0);
  const only = league.odds("", 1, 1); // just season 0
  assert.equal(rounds.length, 38);
  assert.equal(rounds[0].matches.length, 10);
  for (const [place, row] of rounds[37].table.entries()) {
    assert.equal(only[row.team].positionOdds[place], 1);
    assert.equal(only[row.team].averagePoints, row.points);
  }
});

test("reads the places setting", () => {
  assert.equal(league.places("").championsLeague, 5);
  assert.equal(league.places("places, 4, 2, 1, 3").championsLeague, 4);
});

test("gives exactly the same answers from the strengths alone", () => {
  const text = league.strengths();
  assert.doesNotMatch(text, /\d{4}-\d\d-\d\d/); // no match results in it
  const copy = engine.loadStrengths(text);
  assert.deepEqual(copy.teams(), teams);
  assert.deepEqual(copy.odds("", 10000, 1), league.odds("", 10000, 1));
  assert.deepEqual(copy.odds(changes, 10000, 1), league.odds(changes, 10000, 1));
  assert.deepEqual(copy.replay("", 1, 7), league.replay("", 1, 7));
  assert.throws(() => engine.loadStrengths("<!DOCTYPE html>"), /strengths:1: unexpected header/);
});

test("turns C++ errors into normal errors with a clear message", () => {
  assert.throws(() => league.odds("strength, Spurs, attack, 0.9", 10, 1), /changes:1: unknown team 'Spurs'/);
  assert.throws(() => league.odds("", 0, 1), /at least 1 season/);
  assert.throws(() => engine.loadLeague("bad", "", ""), /this season:1/);
  assert.equal(league.odds("", 10, 1).length, 20); // still works afterwards
});
