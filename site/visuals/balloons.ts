import { type Scene, type Layers, type Visual, count, n, blend, previous, points, streakOf, state, order, box } from "./shared.ts";
import { trophy } from "./trophy.ts";

// Balloon race: the higher a balloon flies, the higher its team is in the table.

// One upright strip of a balloon, between two lines of longitude (-1 is the left edge, 1 the right).
const strip = (a: number, b: number) => `M0-50C${n(24 * a)}-50 ${n(34 * a)}-34 ${n(34 * a)}-18C${n(34 * a)} 0 ${n(14 * a)} 14 ${n(8 * a)} 22H${n(8 * b)}C${n(14 * b)} 14 ${n(34 * b)} 0 ${n(34 * b)}-18C${n(34 * b)}-34 ${n(24 * b)}-50 0-50Z`;
const envelope = strip(-1, 1), stitching = [-0.6, -0.2, 0.2, 0.6].map((a) => strip(a, a)).join("");
const cloths = [ // kit patterns
  strip(-0.6, -0.2) + strip(0.2, 0.6), strip(0, 1), "M-29-36Q0-28 29-36L33-26Q0-17-33-26ZM-33-8Q0 2 33-8L28 2Q0 12-28 2Z", strip(-0.25, 0.25),
  "M0-46L9-39L5-29H-5L-9-39ZM-31-30L-22-34L-17-26L-23-19L-33-20ZM31-30L22-34L17-26L23-19L33-20ZM-14 0L-6-4L-3 5L-9 12L-16 8ZM14 0L6-4L3 5L9 12L16 8Z", // a football
  strip(-1, -0.6) + strip(0.6, 1),
];

function draw(s: Scene): Layers {
  const { width: w, height: h } = s, columns = w > 480 ? [2, 0, 3, 1, 4] : [1, 3, 0, 2], across = columns.length, time = s.time, t = s.progress;
  // Each place is one step lower, so a balloon has as many steps to itself as there are columns.
  const step = (h - 20) / (count - 1 + across), scale = Math.min((step * across * 0.97) / 100, w / across / 72);
  const slot = (place: number) => [((columns[place % across] + 0.5) / across) * w, 10 + (place + across / 2) * step];
  const cloud = (x: number, y: number, r: number, name = "cloud") => `<path class="${name}" d="M${n(x - r * 2.2)} ${n(y)}a${n(r * 0.8)} ${n(r * 0.8)} 0 0 1 ${n(r * 0.7)}-${n(r * 0.9)}a${n(r * 1.2)} ${n(r * 1.2)} 0 0 1 ${n(r * 2.1)}-${n(r * 0.4)}a${n(r * 0.9)} ${n(r * 0.9)} 0 0 1 ${n(r * 1.6)} ${n(r * 1.3)}Z"/>`;

  // Sky: sunshine at the top, gray weather where teams go down.
  const sun = [w * 0.86, h * 0.09], ground = h * 0.9;
  let rays = "", birds = "", far = "", near = "";
  for (let i = 0; i < 14; ++i) { const a = (i / 14) * 2 * Math.PI, end = (turn: number) => `${n(sun[0] + Math.cos(a + turn) * h * 0.3)} ${n(sun[1] + Math.sin(a + turn) * h * 0.3)}`; rays += `M${n(sun[0])} ${n(sun[1])}L${end(-0.09)}L${end(0.09)}Z`; }
  for (let i = 0; i < 5; ++i) { const x = ((0.1 + time * 0.03) % 1.2) * w + (i - 2) * 13, y = h * 0.3 + Math.abs(i - 2) * 7, flap = 3 + Math.sin(time * 14 + i) * 2; birds += `M${n(x - 6)} ${n(y - flap)}Q${n(x - 2)} ${n(y - flap)} ${n(x)} ${n(y)}Q${n(x + 2)} ${n(y - flap)} ${n(x + 6)} ${n(y - flap)}`; }
  [[0.1, 0.13, 0.03], [0.55, 0.2, 0.022], [0.95, 0.37, 0.028], [0.3, 0.45, 0.034], [0.7, 0.6, 0.026]].forEach(([x, y, r], i) => { far += cloud(((x + time * (0.006 + i * 0.002)) % 1.25) * w - w * 0.1, y * h, r * h); });
  for (let i = 0; i < 5; ++i) near += cloud(((i * 0.27 + time * 0.011) % 1.35) * w - w * 0.17, h * (0.84 + (i % 2) * 0.05), h * 0.04, "storm");
  let out = `<clipPath id="sky-edge"><path d="${box(0, 0, w, h)}"/></clipPath><linearGradient id="sky-color" x2="0" y2="1"><stop class="sky-top"/><stop class="sky-low" offset="1"/></linearGradient><g clip-path="url(#sky-edge)"><path fill="url(#sky-color)" d="${box(0, 0, w, h)}"/><path class="sunrays" d="${rays}"/><circle class="sun" cx="${n(sun[0])}" cy="${n(sun[1])}" r="${n(h * 0.045)}"/>`;

  // Below: mountains, fields, and the ground they all took off from.
  out += `<path class="peak" d="M0 ${n(ground)}L${n(w * 0.12)} ${n(h * 0.78)}L${n(w * 0.24)} ${n(h * 0.85)}L${n(w * 0.4)} ${n(h * 0.74)}L${n(w * 0.58)} ${n(h * 0.86)}L${n(w * 0.74)} ${n(h * 0.77)}L${n(w)} ${n(h * 0.88)}V${n(h)}H0Z"/><path class="snow" d="M${n(w * 0.4)} ${n(h * 0.74)}l${n(w * 0.045)} ${n(h * 0.03)}l${n(-w * 0.03)}-${n(h * 0.006)}l${n(-w * 0.02)} ${n(h * 0.012)}l${n(-w * 0.04)}-${n(h * 0.006)}Z"/>` +
    `<path class="hill" d="M0 ${n(ground)}Q${n(w * 0.25)} ${n(h * 0.86)} ${n(w * 0.5)} ${n(ground)}T${n(w)} ${n(h * 0.89)}V${n(h)}H0Z"/>`;
  const gx = w / 2, gy = h * 0.965, rx = w * 0.19, ry = h * 0.03;
  out += `<path class="lights" d="${[-1, 1].map((side) => `M${n(gx + side * rx * 1.05)} ${n(gy)}v${n(-h * 0.075)}m-6 0h12`).join("")}"/><path class="arena" d="M${n(gx - rx)} ${n(gy - ry * 0.4)}v${n(ry * 0.8)}a${n(rx)} ${n(ry)} 0 0 0 ${n(rx * 2)} 0v${n(-ry * 0.8)}Z"/><ellipse class="arena-roof" cx="${n(gx)}" cy="${n(gy - ry * 0.4)}" rx="${n(rx)}" ry="${n(ry)}"/><ellipse class="lawn" cx="${n(gx)}" cy="${n(gy - ry * 0.4)}" rx="${n(rx * 0.7)}" ry="${n(ry * 0.62)}"/><path class="chalk light" d="M${n(gx)} ${n(gy - ry)}v${n(ry * 1.2)}"/></g>`;
  const scenery = out;
  out = `<g clip-path="url(#sky-edge)">${far}<path class="birds" d="${birds}"/>${near}</g>`;

  const before = s.places[previous(s)], after = s.places[s.round];
  // Climbers pass in front.
  for (const team of order(s).sort((a, b) => before[a] - after[a] - (before[b] - after[b]))) {
    const a = slot(before[team]), b = slot(after[team]), climb = Math.sign(before[team] - after[team]), swing = Math.sin(Math.PI * t), run = streakOf(s, team), total = points(s, team);
    const hot = run >= 3, cold = run <= -3, x = blend(a[0], b[0], t) + Math.sin(time * 1.7 + team) * 2, y = blend(a[1], b[1], t) + Math.sin(time * 2.3 + team * 2) * 1.5;
    const tilt = Math.max(-9, Math.min(9, (b[0] - a[0]) * 0.05)) * swing, flicker = Math.sin(time * 60 + team) * 1.5, burn = hot ? 13 : climb > 0 && t < 1 ? 5 + 6 * swing : 4;
    // A full load is five sandbags. One goes for every 16 points.
    let bags = "", weather = "";
    for (let i = Math.floor(total / 16); i < 5; ++i) bags += `M${[-8, 8, -4, 4, 0][i]} 46v3.5h0`;
    if (cold) {
      let rain = "";
      for (let i = 0; i < 7; ++i) rain += `M${n(-24 + i * 8)} ${n(-32 + ((i * 11 + time * 60) % 26))}l-2 6`;
      weather = `<path class="rain" d="${rain}"/>${cloud(0, -36, 11, "storm dark")}<path class="bolt" d="M20-36l-5 9h5l-4 9 10-12h-5l4-6Z"/>`;
    }
    out += `<g class="balloon ${state(s, team)}" transform="translate(${n(x)} ${n(y)}) rotate(${n(tilt)}) scale(${scale.toFixed(3)})">` +
      (hot ? '<circle class="warmth" cy="-14" r="42"/>' : "") +
      `<path class="cloth" d="${envelope}"/><path class="kit-mark" d="${cloths[(team * 5 + Math.floor(team / 6)) % 6]}"/><path class="seams" d="${stitching}"/><path class="shadow-side" d="${strip(0.55, 1)}"/><path class="gleam" d="M-22-36Q-15-44-8-46"/><path class="rim" d="${envelope}"/><path class="skirt" d="M-8 22H8L6 26H-6Z"/>` +
      `<path class="ropes" d="M-7 26L-8 37M7 26L8 37M-2.5 26L-3 37M2.5 26L3 37"/><path class="burner" d="M0 ${n(33 - burn * 1.3 - flicker)}Q${n(burn * 0.42)} 30 0 34Q${n(-burn * 0.42)} 30 0 ${n(33 - burn * 1.3 - flicker)}Z"/>` +
      `<path class="crew" d="M-4 35.5h0M4 35.5h0"/>${cold ? "" : `<path class="cheer" d="M-5.5 38L-8 ${hot ? 30 : 36}M5.5 38L8 ${hot ? 30 : 36}"/>`}<path class="basket" d="M-9 37.500H9L7.5 47H-7.500Z"/><path class="weave" d="M-8.5 40.500H8.500M-8 43.500H8M-4 38V47M0 38V47M4 38V47"/><path class="bags" d="${bags}"/>` +
      `${weather}<path class="tag" d="M-29-24H29V-7H-29Z"/><text y="-10.8" style="font-size:14px">${s.codes[team]} ${Math.round(total)}</text>` +
      `<text class="place" x="20" y="45" style="font-size:12px">${after[team] + 1}</text>${after[team] === 0 && s.round ? trophy(-20, 38, 9) : ""}</g>`;
  }
  return [scenery, out];
}

export const balloons: Visual = { name: "Balloon race", caption: "The higher the balloon, the higher the team. Points drop sandbags, wins in a row fire the burner, and losing runs bring rain", phoneHeight: 600, draw };
