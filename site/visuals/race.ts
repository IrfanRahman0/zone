import { siteName } from "../site.ts";
import { type Scene, type Layers, type Visual, rounds, teams, n, blend, previous, points, streakOf, state, order, box } from "./shared.ts";
import { trophy } from "./trophy.ts";

// Grand prix: twenty cars on one circuit, three laps in a season.

const corners: [number, number][] = [[1, 1], [0, 1], [0.02, 0.67], [0.4, 0.61], [0.34, 0.37], [0, 0.33], [0.05, 0.02], [0.6, 0], [1, 0.1], [0.97, 0.36], [0.68, 0.4], [0.72, 0.64], [1, 0.69]];

// Everything that stays the same while the cars drive. Kept until the picture changes size.
type Circuit = { size: string; scenery: string; lane: number; long: number; line: number; screen: [number, number, number]; on: (distance: number) => [number, number]; pad: [number, number] };
let circuit: Circuit | undefined;

function buildCircuit(w: number, h: number): Circuit {
  const lane = Math.min(w * 0.098, h * 0.08), side = 14 + lane * 0.62, top = lane * 0.5 + 34, foot = h - lane * 0.5 - 52;
  const spot = ([x, y]: [number, number]): [number, number] => [side + x * (w - 2 * side), top + y * (foot - top)];
  const turns = corners.map(spot), between = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  // Round off every corner, then measure the whole lap.
  const path: [number, number][] = [], bends: string[] = [];
  turns.forEach((c, i) => {
    const a = turns.at(i - 1)!, b = turns[(i + 1) % turns.length], cut = Math.min(lane * 1.7, between(a, c) * 0.47, between(c, b) * 0.47);
    const p = [0, 1].map((k) => c[k] + ((a[k] - c[k]) * cut) / between(a, c)), q = [0, 1].map((k) => c[k] + ((b[k] - c[k]) * cut) / between(c, b));
    const bend = Array.from({ length: 13 }, (_, j): [number, number] => { const f = j / 12; return [0, 1].map((k) => (1 - f) ** 2 * p[k] + 2 * f * (1 - f) * c[k] + f * f * q[k]) as [number, number]; });
    path.push(...bend);
    bends.push(bend.map((x) => x.map(n).join(" ")).join("L"));
  });
  const until = [0];
  path.forEach((p, i) => until.push(until[i] + between(p, path[(i + 1) % path.length])));
  const long = until[path.length];
  const on = (distance: number): [number, number] => {
    const d = ((distance % long) + long) % long;
    let i = 0;
    while (until[i + 1] < d) ++i;
    const a = path[i], b = path[(i + 1) % path.length], f = (d - until[i]) / (until[i + 1] - until[i] || 1);
    return [blend(a[0], b[0], f), blend(a[1], b[1], f)];
  };
  const track = `M${path.map((p) => p.map(n).join(" ")).join("L")}Z`, along = Array.from({ length: 140 }, (_, i) => on((i / 140) * long));
  const clear = (x: number, y: number, room: number) => along.every((p) => between(p, [x, y]) > room);

  // The fields, a football pitch in the middle, a lake with a boat, and the pits.
  let out = `<clipPath id="race-edge"><path d="${box(0, 0, w, h)}"/></clipPath><g clip-path="url(#race-edge)"><path class="infield" d="${box(0, 0, w, h)}"/>`, stripes = "";
  for (let i = -h; i < w; i += 44) stripes += `M${n(i)} ${n(h)}l${n(h)}-${n(h)}h22l${n(-h)} ${n(h)}Z`;
  out += `<path class="mown" d="${stripes}"/>`;
  turns.forEach((c, i) => {
    const a = turns.at(i - 1)!, b = turns[(i + 1) % turns.length], dx = c[0] - (a[0] + b[0]) / 2, dy = c[1] - (a[1] + b[1]) / 2, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far;
    out += `<ellipse class="gravel" cx="${n(c[0])}" cy="${n(c[1])}" rx="${n(lane * 1.15)}" ry="${n(lane)}"/>`;
    const x = c[0] + ux * lane * 0.75, y = c[1] + uy * lane * 0.75;
    out += `<path class="tyres" d="M${n(x - uy * lane * 0.75)} ${n(y + ux * lane * 0.75)}L${n(x + uy * lane * 0.75)} ${n(y - ux * lane * 0.75)}"/>`;
  });
  const [px, py] = spot([0.5, 0.2]), pw = w * 0.36, ph = Math.min(h * 0.12, pw * 0.62);
  let mown = "";
  for (let i = 0; i < 8; i += 2) mown += box(px - pw / 2 + (i * pw) / 8, py - ph / 2, pw / 8, ph);
  out += `<path class="lawn" d="${box(px - pw / 2 - 4, py - ph / 2 - 4, pw + 8, ph + 8)}"/><path class="mown strong" d="${mown}"/><path class="chalk light" d="${box(px - pw / 2, py - ph / 2, pw, ph)}M${n(px)} ${n(py - ph / 2)}v${n(ph)}` +
    `${box(px - pw / 2, py - ph * 0.3, pw * 0.15, ph * 0.6)}${box(px + pw * 0.35, py - ph * 0.3, pw * 0.15, ph * 0.6)}"/><circle class="chalk light" cx="${n(px)}" cy="${n(py)}" r="${n(ph * 0.2)}"/>`;
  const [lx, ly] = spot([0.06, 0.5]), lr = w * 0.15, lt = Math.min(h * 0.045, lr * 0.6);
  out += `<ellipse class="shore" cx="${n(lx)}" cy="${n(ly)}" rx="${n(lr + 5)}" ry="${n(lt + 5)}"/><ellipse class="lake" cx="${n(lx)}" cy="${n(ly)}" rx="${n(lr)}" ry="${n(lt)}"/><path class="waves" d="M${n(lx - lr * 0.5)} ${n(ly + lt * 0.4)}q5-4 10 0t10 0M${n(lx + lr * 0.25)} ${n(ly - lt * 0.35)}q5-4 10 0t10 0"/>` +
    `<path class="hull" d="M${n(lx - 2)} ${n(ly + 3)}h20l-4 6h-13Z"/><path class="sail" d="M${n(lx + 7)} ${n(ly + 1)}v-19l11 19ZM${n(lx + 5)} ${n(ly + 1)}v-15l-7 15Z"/>`;
  const [bx, by] = spot([0.36, 1]), bw = w * 0.5, pits = by - lane * 0.5 - 62, garages = 8;
  let doors = "", crew = "";
  for (let i = 0; i < garages; ++i) { const x = bx - bw / 2 + ((i + 0.17) * bw) / garages; doors += box(x, pits + 11, (bw / garages) * 0.66, 13); crew += `M${n(x + 4)} ${n(pits + 29)}h0M${n(x + 11)} ${n(pits + 30)}h0`; }
  out += `<path class="pit-lane" d="M${n(bx - bw / 2 - 26)} ${n(by - lane * 0.4)}Q${n(bx - bw / 2 - 18)} ${n(pits + 31)} ${n(bx - bw / 2)} ${n(pits + 31)}H${n(bx + bw / 2)}Q${n(bx + bw / 2 + 18)} ${n(pits + 31)} ${n(bx + bw / 2 + 26)} ${n(by - lane * 0.4)}"/>` +
    `<path class="arena" d="${box(bx - bw / 2, pits, bw, 24)}"/><path class="arena-roof" d="${box(bx - bw / 2 - 3, pits - 4, bw + 6, 11)}"/><path class="arches" d="${doors}"/><path class="pit-crew" d="${crew}"/><text class="sign-text" x="${n(bx)}" y="${n(pits + 5)}">${siteName.toUpperCase()}</text>`;
  // Trees wherever nothing else is.
  let shades = "", crowns = "";
  for (let i = 0; i < 260; ++i) {
    const x = (i * 0.61803 % 1) * w, y = ((i * 0.7548776 + 0.3) % 1) * (h - 60), r = 4.5 + (i * 7) % 5;
    const inside = (cx: number, cy: number, a: number, b: number) => Math.abs(x - cx) < a && Math.abs(y - cy) < b;
    if (!clear(x, y, lane * 1.05 + r) || inside(px, py, pw / 2 + 14, ph / 2 + 14) || inside(lx, ly, lr + 14, lt + 22) || inside(bx, pits + 14, bw / 2 + 36, 34) || inside(...spot([0.93, 0.53]), w * 0.16, 44) || inside(...spot([0.54, 0.5]), 24, 24)) continue;
    shades += `<circle cx="${n(x + 2)}" cy="${n(y + 2.5)}" r="${n(r)}"/>`;
    crowns += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/><circle class="leaf" cx="${n(x - 1.5)}" cy="${n(y - 1.5)}" r="${n(r * 0.5)}"/>`;
  }
  out += `<g class="tree-shade">${shades}</g><g class="tree">${crowns}</g>`;

  // The road: striped curbs in the corners, white edges, and the dark line the tyres leave.
  const wide = (extra: number) => `style="stroke-width:${n(lane + extra)}"`, curbs = `M${bends.join("M")}`;
  out += `<path class="verge" ${wide(4)} d="${track}"/><path class="curb" ${wide(11)} d="${curbs}"/><path class="curb red" ${wide(11)} d="${curbs}"/><path class="verge" ${wide(3)} d="${track}"/><path class="tarmac" ${wide(0)} d="${track}"/><path class="rubber" ${wide(-lane * 0.52)} d="${track}"/><path class="dashes" d="${track}"/>`;
  // Start line, grid boxes and the lights over the road.
  const straight = turns[0][0] - turns[1][0], line = until[12] + path[12][0] - turns[1][0] - straight * 0.5, [sx, sy] = on(line); // halfway along
  let flag = "", grid = "";
  for (let i = 0; i < 14; ++i) flag += box(sx - 5 + (i % 2) * 5, sy - lane / 2 + (i * lane) / 14, 5, lane / 14);
  for (let i = 0; i < 6; ++i) grid += `M${n(sx + 16 + i * lane * 0.7)} ${n(sy + (i % 2 ? 0.06 : -0.42) * lane)}v${n(lane * 0.36)}`;
  out += `<path class="start" d="${box(sx - 5, sy - lane / 2, 10, lane)}"/><path class="checker" d="${flag}"/><path class="grid-box" d="${grid}"/>`;
  // The main stand, full of fans.
  const sTop = by + lane * 0.5 + 12, dot = 4.6;
  let fans = "", others = "", posts = "";
  for (let row = 0, y = sTop + 7; y < h - 9; ++row, y += dot * 1.45) for (let i = 0, x = w * 0.06 + (row % 2) * 3; x < w * 0.94; ++i, x += dot * 1.45) { if ((i * 7 + row * 5) % 11 < 6) fans += `M${n(x)} ${n(y)}h0`; else others += `M${n(x)} ${n(y)}h0`; }
  for (let i = 0; i <= 8; ++i) posts += `M${n(w * (0.04 + i * 0.115))} ${n(sTop)}V${n(h)}`;
  out += `<path class="stand-back" d="${box(w * 0.04, sTop, w * 0.92, h - sTop)}"/><g class="far-stand" style="stroke-width:${dot}"><path d="${fans}"/><path class="other" d="${others}"/></g><path class="stairs" d="${posts}"/><path class="arena-roof" d="${box(w * 0.03, h - 6, w * 0.94, 6)}"/></g>`;
  const zw = Math.min(92, w * 0.19), zy = spot([0, 0.53])[1];
  return { size: `${w}x${h}`, scenery: out, lane, long, line, screen: [w - zw / 2 - 3, zy, zw], on, pad: spot([0.54, 0.5]) };
}

const stripes = [ // painted on the cars
  "M-14-1.3H19V1.3H-14Z", "M-13-6.500L1-6.500L-4-3.500H-14ZM-13 6.500L1 6.500L-4 3.500H-14Z", "M9-3.200L20-1.500V1.500L9 3.200Z", "M-10-7L-5-7.200L-9 7.200L-13 6Z", "M-14-3.200H-3V0H-14Z",
];

function draw(s: Scene): Layers {
  const { width: w, height: h, time } = s;
  if (circuit?.size !== `${w}x${h}`) circuit = buildCircuit(w, h);
  const { scenery, lane, long, line, screen, on, pad } = circuit, gap = long / 21.5, front = line + (time * 3 * long) / rounds, u = lane / 27, t = s.progress, ahead = -26 * u + (time / rounds) * 60 * u; // from just behind the line to just over it
  const before = s.places[previous(s)], after = s.places[s.round], leader = after.indexOf(0), wide = Math.max(45, Math.min(62, w * 0.1)), tall = wide * 0.32;
  let trails = "", cars = "", plates = "";
  for (const team of [...teams].sort((a, b) => before[a] - after[a] - (before[b] - after[b]))) {
    const place = blend(before[team], after[team], t), climb = Math.sign(before[team] - after[team]), d = front + ahead - place * gap, run = streakOf(s, team), hot = run >= 3, cold = run <= -3;
    const [ax, ay] = on(d - 9 * u), [bx, by] = on(d + 9 * u), angle = Math.atan2(by - ay, bx - ax);
    // Overtaking cars pull out to one side, and the ones being passed keep to the other.
    const out = (climb * Math.sin(Math.PI * t) * 0.27 + Math.sin(time * 2 + team * 1.7) * 0.04) * lane, x = (ax + bx) / 2 - Math.sin(angle) * out, y = (ay + by) / 2 + Math.cos(angle) * out;
    const turn = (angle * 180) / Math.PI, flicker = Math.sin(time * 90 + team) * 2;
    let back = "";
    if (hot) back = `<path class="flame" d="M-20-3L${n(-33 + flicker)} 0L-20 3Z"/><path class="spark" d="M-20-1.500L${n(-27 + flicker)} 0L-20 1.500Z"/><path class="speed" d="M-26-8H-44M-30 8H-50"/>`;
    if (cold) for (let i = 0; i < 4; ++i) { const rise = (i / 4 + time * 1.5) % 1; back += `<circle class="exhaust" cx="${n(-18 - rise * 26)}" cy="${n(Math.sin(rise * 6 + i) * 3)}" r="${n(3 + rise * 6)}" style="opacity:${((1 - rise) * 0.75).toFixed(2)}"/>`; }
    if (back) trails += `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) scale(${u.toFixed(3)})">${back}</g>`;
    cars += `<g class="car ${state(s, team)}" transform="translate(${n(x)} ${n(y)}) rotate(${n(turn)}) scale(${u.toFixed(3)})"><path class="shade" d="M-20-7H20V11H-20Z"/>` +
      `<path class="arms" d="M10-8L6 0L10 8M-12-8L-8 0L-12 8"/><path class="rubber-tyre" d="M7-10.500h7.500v4.500H7ZM7 6h7.500v4.500H7ZM-16-11h8.500v5H-16ZM-16 6h8.500v5H-16Z"/>` +
      `<path class="wing" d="M16.5-9H20V9H16.500ZM-21.5-7.500H-17.500V7.500H-21.500Z"/><path class="shell" d="M21-1.500L9-3.200L3-4C0-7.5-10-7.7-14-4.500L-18-2.500V2.500L-14 4.500C-10 7.7 0 7.5 3 4L9 3.200L21 1.500Z"/><path class="livery" d="${stripes[(team * 3 + Math.floor(team / 5)) % 5]}"/>` +
      `<ellipse class="cockpit" cx="1" rx="4.6" ry="2.5"/><circle class="helmet" cx=".3" r="2"/><path class="halo" d="M-3.5-2.600Q5-3 5.5 0Q5 3-3.5 2.600M5.5 0H9"/></g>`;
    const py = y - (Math.abs(Math.sin(angle)) * 21 + Math.abs(Math.cos(angle)) * 11) * u - 3;
    plates += `<g class="plate ${state(s, team)}"><path d="${box(x - wide / 2, py - tall, wide, tall)}"/><text x="${n(x)}" y="${n(py - tall * 0.23)}" style="font-size:${n(tall * 0.8)}px">${s.codes[team]} ${Math.round(points(s, team))}</text></g>` +
      (team === leader && s.round ? trophy(x + wide / 2 + 8, py - tall / 2, 8) : "");
  }
  // The big screen and a helicopter over the infield.
  const [zx, zy, zw] = screen, zh = zw * 0.5, [hx, hy] = [pad[0] + Math.sin(time * 0.9) * lane * 0.35, pad[1] + Math.cos(time * 0.7) * lane * 0.35], blade = time * 900;
  const board = `<path class="trunk" d="M${n(zx - zw * 0.3)} ${n(zy + zh / 2)}v9M${n(zx + zw * 0.3)} ${n(zy + zh / 2)}v9"/><path class="big-screen" d="${box(zx - zw / 2, zy - zh / 2, zw, zh)}"/><text class="screen-text" x="${n(zx)}" y="${n(zy - zh * 0.08)}" style="font-size:${n(zw * 0.165)}px">Lap ${Math.min(3, Math.floor((time * 3) / rounds) + 1)} of 3</text><text class="screen-text" x="${n(zx)}" y="${n(zy + zh * 0.3)}" style="font-size:${n(zw * 0.165)}px">Round ${s.round}</text>`;
  const copter = `<g transform="translate(${n(hx)} ${n(hy)}) rotate(${n(Math.sin(time * 0.8) * 35)}) scale(${(u * 0.9).toFixed(3)})"><ellipse class="shade" cx="7" cy="12" rx="15" ry="6"/><path class="copter" d="M-22-1H-4V1H-22ZM-24-5h3v10h-3Z"/><ellipse class="copter" cx="3" rx="10" ry="6"/><path class="glass" d="M6-4.500Q14-3 13 0Q14 3 6 4.500Z"/><path class="blades" transform="translate(2 0) rotate(${n(blade)})" d="M-19 0H19M0-19V19"/></g>`;
  return [scenery, board + trails + cars + copter + plates];
}

export const race: Visual = { name: "Grand prix", caption: "Three laps in a season, in league order. Winning runs fire the exhaust, and losing runs smoke the engine", phoneHeight: 600, draw };
