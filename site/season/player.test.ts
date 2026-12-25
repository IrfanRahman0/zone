import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { SeasonPlayer } from "./player.ts";

// A pretend screen, so the tests decide when each frame happens.
let now = 0, waiting: FrameRequestCallback | undefined;
beforeEach(() => {
  now = 0;
  waiting = undefined;
  performance.now = () => now;
  globalThis.requestAnimationFrame = (step) => { waiting = step; return 1; };
  globalThis.cancelAnimationFrame = () => { waiting = undefined; };
});
function run(ms: number): void {
  for (const end = now + ms; now < end;) {
    now += 50;
    const step = waiting;
    waiting = undefined;
    step?.(now);
  }
}

test("a season plays to the end and stops there", () => {
  const player = new SeasonPlayer(3);
  player.play();
  assert.deepEqual(player.snapshot(), { round: 1, playing: true, over: false });
  run(5000);
  assert.deepEqual(player.snapshot(), { round: 3, playing: false, over: true });
  assert.deepEqual(player.moment(), { progress: 1, time: 3 });
  player.play();
  assert.equal(player.snapshot().round, 1, "playing again starts over");
});

test("pausing lets the round finish, and playing carries on from there", () => {
  const player = new SeasonPlayer(3);
  player.play();
  run(300);
  player.pause();
  assert.ok(player.moment().progress < 1, "nothing snaps into place");
  run(2000);
  assert.deepEqual(player.snapshot(), { round: 1, playing: false, over: false });
  assert.equal(player.moment().progress, 1);
  player.play();
  assert.equal(player.snapshot().round, 2);
});

test("pausing and playing within one round does not skip a round", () => {
  const player = new SeasonPlayer(3);
  player.play();
  run(300);
  player.pause();
  player.play();
  run(300);
  assert.deepEqual(player.snapshot(), { round: 1, playing: true, over: false });
});

test("a new speed or a slow frame never makes the teams jump", () => {
  const player = new SeasonPlayer(3);
  player.play();
  run(300);
  const before = player.moment().time;
  player.speed = 450;
  assert.equal(player.moment().time, before);
  now += 60_000; // the tab was hidden for a minute
  run(50);
  assert.ok(player.moment().time - before < 0.25);
});

test("skipping shows the final table at once", () => {
  const player = new SeasonPlayer(3);
  player.play();
  run(300);
  player.skip();
  assert.deepEqual(player.snapshot(), { round: 3, playing: false, over: true });
  run(1000);
  assert.equal(player.snapshot().round, 3);
});

test("with animations off, teams go straight to their places", () => {
  const player = new SeasonPlayer(3, () => true);
  player.play();
  assert.equal(player.moment().progress, 1);
});

test("stopping in the last round ends the season, so there is never an extra round", () => {
  const player = new SeasonPlayer(2);
  player.play();
  run(1200);
  assert.equal(player.snapshot().round, 2);
  player.stop();
  assert.deepEqual(player.snapshot(), { round: 2, playing: false, over: true });
});
