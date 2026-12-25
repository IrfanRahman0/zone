import { siteName } from "../site.ts";
import { type Scene, n, blend, box } from "./shared.ts";

// The pitch and the players, shared by Tactics board and Passing game.
const shirt = "M-.32-.88Q0-.64 .32-.88L.62-.78 1-.32 .74-.1 .56-.28V.92H-.56V-.28L-.74-.1-1-.32-.62-.78Z";

export function pitch(s: Scene, shrink: number, zones: boolean) {
  const h = s.height, w = Math.min(s.width, h), left = (s.width - w) / 2, top = h * 0.14, foot = h - 24;
  const size = (up: number) => 1 / (1 + shrink * up); // further away is smaller
  const at = (up: number, across: number): [number, number] =>
    [left + w / 2 + (across - 0.5) * w * 0.96 * size(up), foot - ((foot - top) * (1 - size(up))) / (1 - size(1))];
  const line = (...corners: [number, number][]) => `M${corners.map(([up, across]) => at(up, across).map(n).join(" ")).join("L")}`;
  const area = (up: number, across: number, depth: number, width: number) =>
    `${line([up, across], [up, across + width], [up + depth, across + width], [up + depth, across])}Z`;
  const curve = (up: number, from: number, to: number, tall: number, wide: number) =>
    line(...Array.from({ length: 25 }, (_, i): [number, number] => {
      const angle = blend(from, to, i / 24) * Math.PI;
      return [up + Math.sin(angle) * tall, 0.5 + Math.cos(angle) * wide];
    }));

  // The far stand, the boards in front of it and the grass.
  const [boardLeft, back] = at(1, -0.05), [boardRight] = at(1, 1.05), board = h * 0.03, dot = Math.max(3, w * 0.0105);
  let fans = "", others = "";
  for (let row = 0, y = back - board - dot; y > dot; ++row, y -= dot * 1.5)
    for (let i = 0, x = boardLeft - row * 5 + (row % 2) * dot; x < boardRight + row * 5; ++i, x += dot * 1.9) {
      const seat = `M${n(x)} ${n(y)}h0`;
      if ((i * 7 + row * 5) % 11 < 7) fans += seat; else others += seat;
    }
  let out = `<g class="far-stand" style="stroke-width:${n(dot * 1.25)}"><path d="${fans}"/><path class="other" d="${others}"/></g><path class="board" d="${box(boardLeft, back - board, boardRight - boardLeft, board)}"/>`;
  for (const part of [0.2, 0.8])
    out += `<text class="board-text" x="${n(blend(boardLeft, boardRight, part))}" y="${n(back - board * 0.27)}" style="font-size:${n(board * 0.6)}px">${siteName.toUpperCase()}</text>`;
  out += `<path class="grass" d="${area(-0.02, -0.03, 1.02, 1.06)}"/>`;
  let mown = "", checks = "";
  for (let i = 0; i < 12; i += 2) mown += area(i / 12, 0, 1 / 12, 1);
  for (let i = 0; i < 8; i += 2) checks += area(0, i / 8, 1, 1 / 8);
  out += `<path class="mown" d="${mown}"/><path class="checks" d="${checks}"/>${zones ? `<path class="top-zone" d="${area(0.79, 0.14, 0.21, 0.72)}"/><path class="low-zone" d="${area(0, 0.14, 0.21, 0.72)}"/>` : ""}`;
  out += `<path class="chalk" d="${area(0, 0, 1, 1)}${area(0.79, 0.14, 0.21, 0.72)}${area(0, 0.14, 0.21, 0.72)}${area(0.925, 0.34, 0.075, 0.32)}${area(0, 0.34, 0.075, 0.32)}` +
    `${line([0.5, 0], [0.5, 1])}${curve(0.5, 0, 2, 0.09, 0.14)}${curve(0.79, 1, 2, 0.04, 0.12)}${curve(0.21, 0, 1, 0.04, 0.12)}"/>`;
  if (zones) for (const [up, across, words] of [[0.965, 0.065, "Top five"], [0.02, 0.07, "Going down"]] as const) {
    const [x, y] = at(up, across);
    out += `<text class="painted" x="${n(x)}" y="${n(y)}" style="font-size:${n(Math.max(8, w * 0.02))}px">${words}</text>`;
  }
  const goal = (up: number, tall: number) => {
    const [x1, y] = at(up, 0.42), [x2] = at(up, 0.58), wide = x2 - x1;
    let net = "";
    for (let i = 1; i < 10; ++i) net += `M${n(x1 + (wide * i) / 10)} ${n(y - tall)}v${n(tall)}`;
    for (let i = 1; i < 5; ++i) net += `M${n(x1)} ${n(y - (tall * i) / 5)}h${n(wide)}`;
    return `<path class="net" d="${net}"/><path class="posts" d="M${n(x1)} ${n(y)}v${n(-tall)}h${n(wide)}v${n(tall)}"/>`;
  };
  out += goal(1, h * 0.042);
  const flags = ([[1, 0], [1, 1], [0, 0], [0, 1]] as const).map(([up, across]) => {
    const [x, y] = at(up, across), tall = 24 * size(up);
    return `<path class="pole" d="M${n(x)} ${n(y)}v${n(-tall)}"/><path class="flag" d="M${n(x)} ${n(y - tall)}l${n(tall * 0.5)} ${n(tall * 0.18)}l${n(-tall * 0.5)} ${n(tall * 0.2)}Z"/>`;
  }).join("");

  return { w, h, size, at, line, out, flags };
}

// One player with their feet at x, y. Everything is measured in half shirt widths.
export function player(x: number, y: number, u: number, stride = 0, armsUp = false, chest = '<path class="band" d="M-.17-3V-1.4H.17V-3"/>'): string {
  const left = (-0.3 + stride).toFixed(2), right = (0.3 - stride).toFixed(2);
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${u.toFixed(2)})"><ellipse class="shade" rx="1.25" ry=".4"/>` +
    `<path class="legs" d="M-.3-1L${left}-.45M.3-1L${right}-.45"/><path class="socks" d="M${left}-.5V-.2M${right}-.5V-.2"/><path class="boots" d="M${left}-.1h-.22M${right}-.1h.22"/>` +
    `<path class="arms-bare" d="${armsUp ? "M-.84-2.75L-1.2-3.75M.84-2.75L1.2-3.75" : "M-.86-2.45L-1.02-1.65M.86-2.45L1.02-1.65"}"/>` +
    `<path class="shorts" d="M-.58-1.5H.58L.66-.85H.08L0-1.1-.08-.85H-.66Z"/><path class="kit" transform="translate(0 -2.3)" d="${shirt}"/>${chest}<circle class="face" cy="-3.55" r=".46"/><path class="hair" d="M-.48-3.55A.48 .48 0 0 1 .48-3.55Q0-3.85-.48-3.55Z"/></g>`;
}
