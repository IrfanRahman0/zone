import { type Scene, type Layers, type Visual, count, teams, n, blend, previous, points, streakOf, state, box } from "./shared.ts";
import { football } from "./football.ts";

// Stadium: a full bowl from above, where every point is a fan in a seat.

const seatsInRow = [6, 7, 8, 9, 10, 10, 11, 12, 13, 14]; // 100 in all
const seats = teams.map((team) =>
  seatsInRow.flatMap((many, row) =>
    Array.from({ length: many }, (_, i) => {
      // A walkway splits the lower tier from the upper one.
      const angle = ((team + 0.08 + 0.84 * ((i + 0.5) / many)) / count) * 2 * Math.PI - Math.PI / 2, far = 0.47 + 0.037 * row + (row > 4 ? 0.035 : 0);
      return [Math.cos(angle) * far, Math.sin(angle) * far];
    })));

function draw(s: Scene): Layers {
  const { width: w, height: h } = s, cx = w / 2, cy = h / 2, plate = Math.max(39, Math.min(56, w * 0.1)), time = s.time;
  const wide = Math.min(w / 2 - plate / 2 - 2, h * 0.62), tall = Math.min(h / 2 - 14, wide * 1.35);
  const round = (far: number, name: string, extra = "") => `<ellipse class="${name}" cx="${n(cx)}" cy="${n(cy)}" rx="${n(wide * far)}" ry="${n(tall * far)}" ${extra}/>`;
  const at = (angle: number, far: number) => `${n(cx + Math.cos(angle) * wide * far)} ${n(cy + Math.sin(angle) * tall * far)}`;
  const slice = (team: number) => ((team / count) * 2 - 0.5) * Math.PI;

  // Outside: trees and paths in the corners, and four floodlight towers.
  let out = "", paths = "";
  for (let i = 0; i < 20; ++i) paths += `M${at(slice(i), 1)}L${at(slice(i), 1.5)}`;
  let trees = "", crowns = "";
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    for (let i = 0; i < 9; ++i) {
      const x = cx + sx * (w / 2 - 8 - ((i * 13) % 46)), y = cy + sy * (h / 2 - 9 - ((i * 29) % 62));
      if (((x - cx) / wide) ** 2 + ((y - cy) / tall) ** 2 < 1.32) continue;
      const r = 5 + ((i * 7) % 4);
      trees += `<circle cx="${n(x + 1.5)}" cy="${n(y + 2)}" r="${r}"/>`;
      crowns += `<circle cx="${n(x)}" cy="${n(y)}" r="${r}"/><circle class="leaf" cx="${n(x - 1.5)}" cy="${n(y - 1.5)}" r="${n(r * 0.5)}"/>`;
    }
  out += `<g class="tree-shade">${trees}</g><g class="tree">${crowns}</g>` + round(1.0, "outer-wall") + round(0.94, "concourse") + round(0.9, "bowl");

  // The pitch, with boards round it, both goals and twenty-two players.
  const pw = wide * 0.52, ph = tall * 0.56, px = cx - pw / 2, py = cy - ph / 2;
  out += `<path class="boards" d="${box(px - 6, py - 6, pw + 12, ph + 12)}"/><path class="lawn" d="${box(px - 3, py - 3, pw + 6, ph + 6)}"/>`;
  let mown = "";
  for (let i = 0; i < 10; i += 2) mown += box(px, py + (i / 10) * ph, pw, ph / 10);
  out += `<path class="mown strong" d="${mown}"/><path class="chalk light" d="${box(px, py, pw, ph)}M${n(px)} ${n(cy)}h${n(pw)}` +
    [0, 1].map((end) => {
      const y = (deep: number) => (end ? py + ph - deep * ph : py), arc = end ? py + ph * 0.84 : py + ph * 0.16;
      return box(cx - pw * 0.3, y(0.16), pw * 0.6, ph * 0.16) + box(cx - pw * 0.15, y(0.06), pw * 0.3, ph * 0.06) + `M${n(cx - pw * 0.13)} ${n(arc)}q${n(pw * 0.13)} ${n((end ? -1 : 1) * ph * 0.07)} ${n(pw * 0.26)} 0`;
    }).join("") + `"/><circle class="chalk light" cx="${n(cx)}" cy="${n(cy)}" r="${n(pw * 0.17)}"/>` +
    `<path class="goal-box" d="${box(cx - pw * 0.09, py - 5, pw * 0.18, 5)}${box(cx - pw * 0.09, py + ph, pw * 0.18, 5)}"/>`;
  let ours = "", theirs = "";
  for (let i = 0; i < 11; ++i) for (const side of [0, 1]) {
    const line = i ? [0.22, 0.42, 0.66][(i - 1) % 3] : 0.05, across = i ? 0.14 + (0.72 * Math.floor((i - 1) / 3)) / 3 : 0.5;
    const up = side ? 1 - line : line, drift = Math.sin(time * 4 + i * 2.1 + side) * 0.035;
    const dot = `M${n(px + pw * (across + drift))} ${n(py + ph * (up + (i ? drift : 0)))}h0`;
    if (side) ours += dot; else theirs += dot;
  }
  const scenery = out;
  out = `<g class="elevens"><path d="${ours}"/><path class="away" d="${theirs}"/></g>` + football(cx + Math.sin(time * 3.1) * pw * 0.3, cy + Math.sin(time * 2.3) * ph * 0.36, 4, time * 500);

  // One block of seats for each team.
  const dot = Math.max(2.2, Math.min(6.4, tall * 0.0178));
  let stairs = "", ribs = "";
  for (const team of teams) {
    const full = points(s, team), run = streakOf(s, team), won = s.progress < 1 && s.standings[s.round][team].points - s.standings[previous(s)][team].points === 3;
    let taken = "", empty = "", scarves = "";
    seats[team].forEach(([x, y], i) => {
      const seat = `M${n(cx + x * wide)} ${n(cy + y * tall)}h0`;
      if (i >= full) empty += seat;
      else if (i % 5 === 2) scarves += seat;
      else taken += seat;
    });
    const a = slice(team), b = slice(team + 1), middle = (a + b) / 2, arc = (far: number, from: number, to: number) => Array.from({ length: 7 }, (_, i) => at(blend(from, to, i / 6), far)).join("L");
    stairs += `M${at(a, 0.45)}L${at(a, 0.89)}`;
    for (let i = 1; i < 4; ++i) ribs += `M${at(blend(a, b, i / 4), 0.9)}L${at(blend(a, b, i / 4), 0.94)}`;
    // Fans jump up after a win, so their seats look bigger for a moment.
    const jump = won ? 1 + 0.4 * Math.abs(Math.sin(s.progress * Math.PI * 3)) : 1;
    let smoke = "";
    if (run >= 3) for (let i = 0; i < 6; ++i) {
      const rise = (i / 6 + time * 0.5) % 1, [x, y] = at(middle + Math.sin(i * 3) * 0.05, blend(0.86, 0.6, rise)).split(" ");
      smoke += `<circle class="smoke" cx="${x}" cy="${y}" r="${n(tall * (0.012 + rise * 0.035))}" style="opacity:${((1 - rise) * 0.4).toFixed(2)}"/>`;
    }
    const x = cx + Math.cos(middle) * wide, y = cy + Math.sin(middle) * tall;
    out += `<g class="stand ${state(s, team)}" style="stroke-width:${n(dot)}"><path class="block" d="M${arc(0.45, a, b)}L${arc(0.89, b, a)}Z"/><path class="empty" d="${empty}"/><g style="stroke-width:${n(dot * jump)}"><path class="taken" d="${taken}"/><path class="scarves" d="${scarves}"/></g>${smoke}</g>` +
      `<g class="plate ${state(s, team)}"><path d="${box(x - plate / 2, y - plate * 0.18, plate, plate * 0.36)}"/><text x="${n(x)}" y="${n(y + plate * 0.095)}" style="font-size:${n(plate * 0.265)}px">${s.codes[team]} ${Math.round(full)}</text></g>`;
  }
  out = out.replace('<g class="stand', `<path class="stairs" d="${stairs}"/><path class="ribs" d="${ribs}"/><g class="stand`) + round(0.665, "walkway");
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = cx + sx * (w / 2 - 15), y = cy + sy * Math.min(h / 2 - 15, tall * 0.98), turn = (Math.atan2(cy - y, cx - x) * 180) / Math.PI;
    out += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)})"><path class="light-cone" d="M6-5L${n(wide * 0.8)}-46V46L6 5Z"/><path class="tower" d="M-6-9H5V9H-6Z"/><path class="bulbs" d="M5-6h0M5-2h0M5 2h0M5 6h0"/></g>`;
  }
  return [scenery, out];
}

export const stadium: Visual = { name: "Stadium", caption: "Every point is a fan in that team's block. Fans jump after a win, and winning runs set off flares", phoneHeight: 480, draw };
