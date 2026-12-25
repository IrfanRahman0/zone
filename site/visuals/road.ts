import { type Scene, type Layers, type Visual, teams, n, blend, previous, points, streakOf, state, box } from "./shared.ts";
import { trophy } from "./trophy.ts";

// Road to the title: twenty team coaches on one long road.

function draw(s: Scene): Layers {
  const { width: w, height: h } = s, top = h * 0.17, gap = (h - top) / 5, side = w * 0.155, step = (w - 2 * side) / 3;
  const long = Math.min(step * 0.8, gap * 0.98), scale = long / 100, lane = long * 0.44 + 9, bulge = Math.min(side - lane / 2 - 2, gap * 0.45), time = s.time;
  const laneY = (row: number) => top + gap * (row + 0.42);
  // Where the road is at a league place. Between places it runs on, round the bends.
  const route = (q: number): [number, number] => {
    if (q < 0) return [w - side + Math.sin(-q * Math.PI) * bulge, laneY(0) - ((1 - Math.cos(-q * Math.PI)) / 2) * gap * 0.8];
    const row = Math.min(4, Math.floor(q / 4)), along = q - row * 4, leftwards = row % 2 === 0; // the way back from the front
    if (along <= 3) return [side + (leftwards ? 3 - along : along) * step, laneY(row)];
    const f = along - 3;
    return [(leftwards ? side : w - side) + (leftwards ? -1 : 1) * Math.sin(f * Math.PI) * bulge, laneY(row) + ((1 - Math.cos(f * Math.PI)) / 2) * gap];
  };

  // Hills, a sun, drifting clouds and the ground at the end of the road.
  let out = `<circle class="sun" cx="${n(w * 0.13)}" cy="${n(top * 0.36)}" r="${n(top * 0.19)}"/><path class="hill far" d="M0 ${n(top * 0.95)}Q${n(w * 0.18)} ${n(top * 0.2)} ${n(w * 0.38)} ${n(top * 0.8)}T${n(w * 0.75)} ${n(top * 0.7)}T${n(w)} ${n(top * 0.75)}V${n(top * 1.1)}H0Z"/>` +
    `<path class="hill" d="M0 ${n(top * 0.85)}Q${n(w * 0.25)} ${n(top * 0.55)} ${n(w * 0.5)} ${n(top * 0.92)}T${n(w)} ${n(top * 0.85)}V${n(h)}H0Z"/>`;
  for (const [start, y, size] of [[0.1, 0.22, 1], [0.45, 0.4, 0.75], [0.75, 0.15, 0.6]]) {
    const x = start * w, r = top * 0.13 * size;
    out += `<path class="cloud" d="M${n(x)} ${n(top * y)}a${n(r)} ${n(r)} 0 0 1 ${n(r * 1.6)}-${n(r * 0.6)}a${n(r * 1.2)} ${n(r * 1.2)} 0 0 1 ${n(r * 2.2)} ${n(r * 0.3)}a${n(r * 0.8)} ${n(r * 0.8)} 0 0 1 ${n(r * 0.7)} ${n(r * 1.1)}h${n(-r * 4.5)}z"/>`;
  }
  // Trees, houses and lamps between the bends.
  for (let row = 0; row < 5; ++row) for (let i = 0; i < 9; ++i) {
    const x = w * (0.1 + i * 0.1) + ((i * 17 + row * 31) % 13) - 6, y = laneY(row) + gap * 0.5 + lane * 0.2 + ((i * 7 + row * 5) % 7), size = Math.min(17, gap * 0.17), kind = (i * 5 + row * 3) % 7;
    const bend = row % 2 === 0 ? x < side + 6 : x > w - side - 6; // keep off the road
    if ((bend && row < 4) || (row === 1 && Math.abs(x - w / 2) < 46) || (row === 3 && Math.abs(x - w / 2) < 46)) continue;
    if (kind < 3) out += `<ellipse class="shade" cx="${n(x)}" cy="${n(y)}" rx="${n(size * 0.5)}" ry="${n(size * 0.16)}"/><path class="trunk" d="M${n(x)} ${n(y)}v${n(-size * 0.5)}"/><circle class="crown" cx="${n(x)}" cy="${n(y - size * 0.9)}" r="${n(size * 0.55)}"/><circle class="leaf" cx="${n(x - size * 0.15)}" cy="${n(y - size * 1.05)}" r="${n(size * 0.26)}"/>`;
    else if (kind < 5) out += `<path class="trunk" d="M${n(x)} ${n(y)}v${n(-size * 0.4)}"/><path class="crown" d="M${n(x)} ${n(y - size * 1.7)}l${n(size * 0.5)} ${n(size * 0.8)}h${n(-size)}ZM${n(x)} ${n(y - size * 1.2)}l${n(size * 0.6)} ${n(size * 0.95)}h${n(-size * 1.2)}Z"/>`;
    else if (kind === 5) out += `<path class="house" d="${box(x - size * 0.7, y - size * 0.9, size * 1.4, size * 0.9)}"/><path class="roof" d="M${n(x - size * 0.9)} ${n(y - size * 0.85)}L${n(x)} ${n(y - size * 1.6)}L${n(x + size * 0.9)} ${n(y - size * 0.85)}Z"/><path class="window" d="${box(x - size * 0.45, y - size * 0.62, size * 0.3, size * 0.3)}${box(x + size * 0.15, y - size * 0.62, size * 0.3, size * 0.62)}"/>`;
    else out += `<path class="trunk" d="M${n(x)} ${n(y)}v${n(-size * 1.6)}h${n(size * 0.45)}"/><circle class="bulb" cx="${n(x + size * 0.45)}" cy="${n(y - size * 1.5)}" r="${n(size * 0.17)}"/>`;
  }
  const line = Array.from({ length: 201 }, (_, i) => route(-1 + i * 0.1).map(n).join(" ")).join("L") + `L-20 ${n(laneY(4))}`;
  out += `<path class="verge" style="stroke-width:${n(lane + 7)}" d="M${line}"/><path class="tarmac" style="stroke-width:${n(lane)}" d="M${line}"/><path class="dashes" d="M${line}"/>`;

  // The ground at the end, with its arches, roof, lights and flags.
  const gx = w - side, gy = laneY(0) - gap * 0.42, gw = Math.min(w * 0.4, side * 2 - 6 + step * 0.35), gh = Math.min(top * 0.62, gy - 18);
  let arches = "", bunting = "", lights = "";
  for (let i = 0; i < 7; ++i) { const x = gx - gw * 0.42 + (i * gw * 0.84) / 7; arches += `M${n(x + 2)} ${n(gy)}v${n(-gh * 0.24)}a${n(gw * 0.045)} ${n(gw * 0.045)} 0 0 1 ${n(gw * 0.09)} 0v${n(gh * 0.24)}Z`; }
  for (let i = 0; i < 6; ++i) { const x = gx - gw * 0.36 + (i * gw * 0.72) / 5, y = gy - gh * (0.84 + 0.1 * Math.sin((i / 5) * Math.PI)); bunting += `M${n(x)} ${n(y)}v-9l${n(7 + (i % 3))} 2.500l-7 2.5`; }
  for (const x of [gx - gw * 0.5, gx + gw * 0.5]) lights += `M${n(x)} ${n(gy)}V${n(gy - gh * 1.15)}M${n(x - 6)} ${n(gy - gh * 1.15)}h12`;
  out += `<path class="lights" d="${lights}"/><path class="arena" d="M${n(gx - gw * 0.46)} ${n(gy)}L${n(gx - gw * 0.42)} ${n(gy - gh * 0.72)}Q${n(gx)} ${n(gy - gh)} ${n(gx + gw * 0.42)} ${n(gy - gh * 0.72)}L${n(gx + gw * 0.46)} ${n(gy)}Z"/><path class="arena-roof" d="M${n(gx - gw * 0.48)} ${n(gy - gh * 0.66)}Q${n(gx)} ${n(gy - gh * 1.02)} ${n(gx + gw * 0.48)} ${n(gy - gh * 0.66)}L${n(gx + gw * 0.44)} ${n(gy - gh * 0.54)}Q${n(gx)} ${n(gy - gh * 0.84)} ${n(gx - gw * 0.44)} ${n(gy - gh * 0.54)}Z"/><path class="arches" d="${arches}"/><path class="bunting" d="${bunting}"/>` + trophy(gx, gy - gh * 0.45, gh * 0.17);
  for (const [q, words] of [[4.5, "Top five"], [16.5, "Going down"]] as const) {
    const [x, y] = route(q), wide = words.length * 5.9 + 12, sy = y - lane / 2 - 25;
    out += `<path class="border-line" d="M${n(x)} ${n(y - lane / 2)}v${n(lane)}"/><path class="trunk" d="M${n(x - wide * 0.3)} ${n(sy + 14)}v13M${n(x + wide * 0.3)} ${n(sy + 14)}v13"/><path class="sign" d="${box(x - wide / 2, sy, wide, 16)}"/><text class="sign-text" x="${n(x)}" y="${n(sy + 12)}">${words}</text>`;
  }

  const before = s.places[previous(s)], after = s.places[s.round];
  const buses = teams.map((team) => {
    const q = blend(before[team], after[team], s.progress), climb = Math.sign(before[team] - after[team]), [x, y0] = route(q), [nx, ny] = route(q - 0.05);
    // Overtaking coaches swing out one way, the ones being passed keep to the other.
    const y = y0 - climb * Math.sin(Math.PI * s.progress) * lane * 0.42, way = nx >= x ? 1 : -1, tilt = (Math.atan2(ny - y0, Math.abs(nx - x)) * 180 * way) / Math.PI;
    const run = streakOf(s, team), bounce = climb && s.progress < 1 ? Math.sin(s.progress * 40 + team) * 0.8 : 0, spin = n(-q * 700);
    let windows = "", heads = "", puffs = "";
    for (let i = 0; i < 5; ++i) { windows += box(-44 + i * 15.5, -17, 13, 13); if ((team + i * 2) % 4) heads += `M${n(-37.5 + i * 15.5)} -7h0`; }
    if (run >= 3) puffs = '<path class="flame" d="M-50 6L-62 2L-57 8L-68 11L-57 13L-62 18L-50 15Z"/><path class="beam" d="M50 8L84-2V22L50 13Z"/>';
    if (run <= -3) for (let i = 0; i < 4; ++i) { const rise = (i / 4 + time * 0.6) % 1; puffs += `<circle class="steam" cx="${n(44 + Math.sin(rise * 5 + i) * 4)}" cy="${n(-8 - rise * 26)}" r="${n(3 + rise * 6)}" style="opacity:${((1 - rise) * 0.7).toFixed(2)}"/>`; }
    const wheel = (at: number) => `<g transform="translate(${at} 19) rotate(${spin})"><circle class="tyre" r="7"/><circle class="hub" r="3.2"/><path class="spokes" d="M-3.2 0H3.200M0-3.200V3.2"/></g>`;
    return { y, team, svg: `<g class="bus ${state(s, team)}" transform="translate(${n(x)} ${n(y - 2 + bounce)}) rotate(${n(tilt)}) scale(${scale.toFixed(3)})"><ellipse class="shade" cy="25" rx="50" ry="4"/><g transform="scale(${way} 1)">${puffs}<path class="body" d="M-50-16Q-50-22-44-22H38Q46-22 48-14L51 4V16Q51 19 48 19H-47Q-50 19-50 16Z"/><path class="glass" d="${windows}M36-17H40Q44-17 45-12L47-4H36Z"/><path class="riders" d="${heads}"/><path class="trim" d="M-50-1.500H50.5"/><path class="vents" d="M-30-22v-3h16v3M4-22v-3h16v3"/><circle class="bulb" cx="48" cy="10" r="2.6"/>${wheel(-31)}${wheel(31)}</g>` +
      `<text y="13.5" style="font-size:14.500px">${s.codes[team]} ${Math.round(points(s, team))}</text></g>` };
  });
  return [out, buses.sort((a, b) => a.y - b.y).map((b) => b.svg).join("")];
}

export const road: Visual = { name: "Title road", caption: "Twenty team coaches race to the ground at the end of the road. Overtake to climb the table", phoneHeight: 560, draw };
