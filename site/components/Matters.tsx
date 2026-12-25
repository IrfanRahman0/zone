import { useEffect, useState } from "react";
import type { MatchImpact, Team } from "../../build-browser/engine.js";
import type { Engine } from "../engine/client.ts";
import { seed } from "../season/load.ts";
import { percent, type Goal } from "../season/odds.ts";

const tries = 2000; // seasons. Enough to rank the matches, and much quicker than 10,000
const listed = 5;

// The matches whose results move the chosen team's chances the most.
export function Matters({ engine, teams, goals, lines, selected }: { engine: Engine; teams: Team[]; goals: Goal[]; lines: string; selected: number }) {
  const [goal, setGoal] = useState(0);
  const [answer, setAnswer] = useState<{ asked: string; matches: MatchImpact[] }>();
  const [problem, setProblem] = useState("");
  const { first, last } = goals[goal];
  const asked = [selected, first, last, lines].join("|");

  useEffect(() => {
    let left = false;
    // The short wait means clicking through teams only asks about the one you stop on.
    const wait = setTimeout(() => {
      engine.ask("matters", lines, tries, seed, selected, first, last).then(
        (matches) => { if (!left) { setAnswer({ asked, matches: matches.slice(0, listed) }); setProblem(""); } },
        (error: Error) => { if (!left) setProblem(error.message); });
    }, 120);
    return () => { left = true; clearTimeout(wait); };
  }, [engine, asked, lines, selected, first, last]);

  return (
    <>
      <h3 className="text-[17px] font-bold">Matches that matter most</h3>
      <label className="mt-2 mb-1.5 flex items-center gap-2.5">
        For
        <select value={goal} onChange={(event) => setGoal(Number(event.target.value))} className="min-h-11 grow border border-soft bg-white/60 px-2.5 hover:border-ink">
          {goals.map(({ phrase }, i) => <option key={phrase} value={i}>{phrase}</option>)}
        </select>
      </label>
      {problem ? <p role="alert" className="font-semibold text-bad">{problem}</p> : (
        <ul aria-label="Matches that matter most" aria-busy={answer?.asked !== asked} className="min-h-72 transition-opacity duration-200 aria-busy:opacity-45">
          {answer?.matches.map(({ match, homeWin, draw, awayWin }) => {
            const low = Math.min(homeWin, draw, awayWin), high = Math.max(homeWin, draw, awayWin);
            return (
              <li key={`${match.home} ${match.away}`} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 py-2">
                <span>{teams[match.home].name} v {teams[match.away].name}</span>
                <b>{percent(low)} to {percent(high)}</b>
                <div className="col-span-full h-1.5 bg-line"><i className="block h-full bg-ink" style={{ marginLeft: percent(low), width: percent(high - low) }} /></div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
