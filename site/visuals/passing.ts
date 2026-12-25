import { type Scene, type Layers, type Visual, teams, n, blend, previous, points, state, box } from "./shared.ts";
import { football } from "./football.ts";
import { pitch, player } from "./pitch.ts";

// Passing game: every match is a pass, and points make a player bigger.

const patterns = [ // drawn on the shirts, so no two neighbors look the same
  "M-.36-3.05V-1.4M.36-3.05V-1.4", "M-.56-2.5H.56M-.56-2.05H.56M-.56-1.6H.56", "M-.5-3.1L.54-1.45", "M0-3V-1.4",
];

function draw(s: Scene): Layers {
  const { w, h, at, size, out: field, flags } = pitch(s, 0.16, false);
  const spots = teams.map((team): [number, number] => {
    const row = Math.floor(team / 4), column = team % 4;
    return [0.815 - row * 0.196 + (column % 2 ? -0.018 : 0.018), 0.13 + (column / 3) * 0.74];
  });
  // The biggest player still fits below the name of the player behind, in every row.
  const tagTall = Math.max(13, w * 0.026), grown = (up: number) => size(up) * 1.08;
  const room = spots.slice(4).map((spot, team) => (at(...spot)[1] - at(...spots[team])[1] - 3 - tagTall) / (4.05 * grown(spot[0])));
  const biggest = Math.min(...room, w * 0.085), smallest = Math.max(6, biggest * 0.27), t = s.progress;
  const won: boolean[] = [], sent: boolean[] = [];
  let out = "", balls = "", gains = "";
  for (const { match, homeGoals, awayGoals } of s.matches) {
    const homeWon = homeGoals > awayGoals, from = homeWon ? match.away : match.home, to = homeWon ? match.home : match.away, draw = homeGoals === awayGoals;
    won[to] = !draw;
    sent[from] = true;
    const a = spots[from], b = spots[to], bend = [(a[0] + b[0]) / 2 + (b[1] - a[1]) * 0.08, (a[1] + b[1]) / 2 - (b[0] - a[0]) * 0.14];
    const on = (part: number) => { const [up, across] = [0, 1].map((k) => (1 - part) ** 2 * a[k] + 2 * (1 - part) * part * bend[k] + part * part * b[k]); return at(up, across); };
    const gone = t * (draw ? 0.5 : 1), [x, y] = on(gone); // a draw stops halfway
    const mine = match.home === s.selected || match.away === s.selected ? "mine" : "";
    out += `<path class="pass ${mine}" d="M${Array.from({ length: 15 }, (_, i) => on((i / 14) * gone).map(n).join(" ")).join("L")}"/>`;
    if (t < 1 || draw) {
      // The ball flies: it lifts off the grass and its shadow stays below.
      const lift = Math.sin(Math.PI * t) * h * 0.07, r = Math.max(5, w * 0.0135);
      balls += `<ellipse class="shade" cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(r * 0.4)}"/>${football(x, y - r * 0.8 - lift, r * (1 + lift / h), gone * 900)}`;
    }
  }
  // The back row first, so nearer players stand in front.
  const men = teams.map((team) => {
    const [x, y] = at(...spots[team]), total = points(s, team), u = blend(smallest, biggest, Math.min(1, total / 90)) * grown(spots[team][0]);
    const gained = s.standings[s.round][team].points - s.standings[previous(s)][team].points, party = won[team] && t > 0.75 && t < 1;
    let ring = "";
    if (gained && t < 1) {
      if (gained === 3) ring = [0, 0.35].map((late) => { const grow = Math.max(0, t - late) / (1 - late); return `<ellipse class="ring" cx="${n(x)}" cy="${n(y)}" rx="${n(u + biggest * 1.9 * grow)}" ry="${n((u + biggest * 1.9 * grow) * 0.36)}" style="opacity:${n(1 - grow)}"/>`; }).join("");
      gains += `<text class="gain" x="${n(x + u * 1.5)}" y="${n(y - u * 3 - 14 * t)}" style="font-size:${n(Math.max(14, w * 0.032))}px;opacity:${n(Math.min(1, 2 - 2 * t))}">+${gained}</text>`;
    }
    const hop = party ? Math.abs(Math.sin((t - 0.75) * Math.PI * 8)) * u * 0.7 : 0, stride = sent[team] && t < 0.35 ? Math.sin((t / 0.35) * Math.PI) * 0.7 : 0;
    const chest = `<path class="pattern" d="${patterns[(team + Math.floor(team / 4)) % 4]}"/><text class="number" y="-1.82" style="font-size:1px">${Math.round(total)}</text>`;
    const wide = Math.max(41, w * 0.086);
    return `${ring}<g class="man ${state(s, team)}">${player(x, y - hop, u, stride, party, chest)}<path class="tag" d="${box(x - wide / 2, y + 3, wide, tagTall)}"/><text class="code" x="${n(x)}" y="${n(y + 3 + tagTall * 0.77)}" style="font-size:${n(tagTall * 0.76)}px">${s.codes[team]} ${Math.round(total)}</text></g>`;
  });
  return [field + flags, out + (t < 1 ? men.join("") + balls : balls + men.join("")) + gains];
}

export const passing: Visual = { name: "Passing game", caption: "Every match is a pass to the winner, and a draw stops halfway. Points make a player bigger", phoneHeight: 580, draw };
