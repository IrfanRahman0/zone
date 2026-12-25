import type { Outcome, Places } from "../../build-browser/engine.js";

// Something to finish the season as. Places count from 1, and both ends are included.
export type Goal = { name: string; phrase: string; first: number; last: number; good: boolean };

export const goalsFor = ({ championsLeague, relegated }: Places, teamCount: number): Goal[] => [
  { name: "Title", phrase: "winning the title", first: 1, last: 1, good: true },
  { name: `Top ${championsLeague}`, phrase: `finishing in the top ${championsLeague}`, first: 1, last: championsLeague, good: true },
  { name: "Relegated", phrase: "being relegated", first: teamCount - relegated + 1, last: teamCount, good: false },
];

export const chance = ({ positionOdds }: Outcome, { first, last }: Goal) =>
  positionOdds.slice(first - 1, last).reduce((sum, odds) => sum + odds, 0);

export const percent = (part: number) => `${(100 * part).toFixed(1)}%`;
