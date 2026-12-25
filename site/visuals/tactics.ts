import { type Scene, type Layers, type Visual, teams, n, previous, points, state, box } from "./shared.ts";
import { football } from "./football.ts";
import { pitch, player } from "./pitch.ts";

// Tactics: the league as a team on a pitch, seen from behind the goal.

// Where each league position stands: [distance up the pitch, across it], 0 to 1.
const spots: [number, number][] = [
  [0.945, 0.5], [0.885, 0.34], [0.885, 0.66], [0.86, 0.19], [0.86, 0.81], // the top five are in the box
  [0.74, 0.5], [0.685, 0.24], [0.685, 0.76],
  [0.59, 0.11], [0.61, 0.37], [0.61, 0.63], [0.59, 0.89], [0.46, 0.25], [0.475, 0.5], [0.46, 0.75], [0.325, 0.34], [0.325, 0.66],
  [0.15, 0.28], [0.15, 0.72], [0.06, 0.5], // the bottom three are in their own box
];
function draw(s: Scene): Layers {
  const { w, h, size, at, line, out, flags } = pitch(s, 0.4, true);
  const before = s.places[previous(s)], after = s.places[s.round], unit = Math.min(w / 40, h / 44), t = s.progress;
  let arrows = "";
  const men = teams.map((team) => {
    const a = spots[before[team]], b = spots[after[team]];
    // Players bend their runs instead of moving in straight lines.
    const bend = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.12, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.12];
    const on = (part: number): [number, number] => [0, 1].map((k) => (1 - part) ** 2 * a[k] + 2 * (1 - part) * part * bend[k] + part * part * b[k]) as [number, number];
    const [up, across] = on(t), u = unit * size(up), [x, y] = at(up, across);
    // The coach's arrow, for teams that move two places or more.
    if (s.round > 1 && Math.abs(before[team] - after[team]) > 1) {
      const [ex, ey] = at(...on(0.97)), [px, py] = at(...on(0.86)), turn = (Math.atan2(ey - py, ex - px) * 180) / Math.PI;
      arrows += `<g class="arrow ${after[team] < before[team] ? "up" : "down"}" style="opacity:${n(t < 1 ? 0.9 : 0.5)}"><path d="${line(...Array.from({ length: 13 }, (_, i) => on((i / 12) * 0.95)))}"/><path class="tip" d="M0 0L-9-5V5Z" transform="translate(${n(ex)} ${n(ey)}) rotate(${n(turn)})"/></g>`;
    }
    const stride = before[team] !== after[team] && t < 1 ? Math.sin(t * Math.PI * 6) * 0.6 : 0, wide = Math.max(39, w * 0.086), tall = Math.max(13, w * 0.028);
    const man = `<g class="man ${state(s, team)}">${player(x, y, u, stride)}` +
      (after[team] === 0 && s.round ? football(x + 1.35 * u, y - 0.3 * u, 0.46 * u, t * 720) : "") +
      `<path class="tag" d="${box(x - wide / 2, y + 3, wide, tall)}"/><text class="code" x="${n(x)}" y="${n(y + 3 + tall * 0.77)}" style="font-size:${n(tall * 0.74)}px">${s.codes[team]} ${Math.round(points(s, team))}</text></g>`;
    return { up, man };
  });
  // Players further away are drawn first, so nearer ones stand in front.
  return [out + flags, arrows + men.sort((a, b) => b.up - a.up).map((m) => m.man).join("")];
}

export const tactics: Visual = { name: "Tactics board", caption: "First place leads the attack. Arrows show who is moving, and the bottom three are stuck in their own box", phoneHeight: 520, draw };
