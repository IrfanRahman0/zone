import type { PlayedMatch, PlayedRound, Standing } from "../../build-browser/engine.js";

export type Result = { opponent: number; home: boolean; us: number; them: number };

// One season, arranged so any team can be looked up in any round. Round 0 is before kick-off.
export type Timeline = {
  rounds: number;
  places: number[][];       // places[round][team], 0 is first
  standings: Standing[][];  // standings[round][team]
  results: Result[][];      // results[round][team], empty for round 0
  matches: PlayedMatch[][]; // matches[round], empty for round 0
};

export function buildTimeline(played: PlayedRound[], teamCount: number): Timeline {
  const teams = Array.from({ length: teamCount }, (_, team) => team);
  const places = [teams], results: Result[][] = [[]];
  const standings: Standing[][] = [teams.map((team) => ({ team, points: 0, goalDifference: 0, streak: 0 }))];
  for (const { table, matches } of played) {
    const place: number[] = [], standing: Standing[] = [], result: Result[] = [];
    table.forEach((row, at) => {
      place[row.team] = at;
      standing[row.team] = row;
    });
    for (const { match: { home, away }, homeGoals, awayGoals } of matches) {
      result[home] = { opponent: away, home: true, us: homeGoals, them: awayGoals };
      result[away] = { opponent: home, home: false, us: awayGoals, them: homeGoals };
    }
    places.push(place);
    standings.push(standing);
    results.push(result);
  }
  return { rounds: played.length, places, standings, results, matches: [[], ...played.map((round) => round.matches)] };
}
