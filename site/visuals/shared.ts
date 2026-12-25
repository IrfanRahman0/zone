// The pictures of a season. Each one returns SVG for the moment on screen, and
// always shows every team's short name.
type Standing = { points: number; streak: number };
type Pass = { match: { home: number; away: number }; homeGoals: number; awayGoals: number };
export type Scene = {
  round: number;       // the round being shown
  progress: number;    // how far the move into it has got, 0 to 1
  time: number;        // rounds played so far, running evenly, for things that never stop moving
  places: number[][];  // places[round][team], 0 is first
  standings: Standing[][];
  matches: Pass[];     // this round's matches
  codes: string[];
  selected: number;
  width: number;
  height: number;
};
// The scenery is only redrawn when it changes, so each frame just draws what is moving.
export type Layers = [scenery: string, moving: string];
export type Visual = { name: string; caption: string; phoneHeight: number; draw: (s: Scene) => Layers };

// shortcut: the drawings expect 20 teams and 38 rounds; change this when custom leagues arrive
export const count = 20, rounds = 38;
export const teams = Array.from({ length: count }, (_, i) => i);
export const n = (x: number) => x.toFixed(1);
export const blend = (from: number, to: number, part: number) => from + (to - from) * part;
const heat = (streak: number) => (streak >= 3 ? "hot" : streak <= -3 ? "cold" : "");
export const previous = (s: Scene) => Math.max(0, s.round - 1);
export const points = (s: Scene, team: number) =>
  Math.max(0, blend(s.standings[previous(s)][team].points, s.standings[s.round][team].points, s.progress));
export const streakOf = (s: Scene, team: number) => s.standings[s.round][team].streak;
export const state = (s: Scene, team: number) => `${heat(streakOf(s, team))} ${team === s.selected ? "mine" : ""}`;
// The chosen team is drawn last, so it is on top.
export const order = (s: Scene) => [...teams.filter((t) => t !== s.selected), s.selected];
export const box = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`;
