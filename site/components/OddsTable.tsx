import { useEffect, useState, type ReactNode } from "react";
import type { Outcome, Places, Team } from "../../build-browser/engine.js";
import type { Engine } from "../engine/client.ts";
import { animationsOff, seasons, seed } from "../season/load.ts";
import { chance, percent, type Goal } from "../season/odds.ts";
import { TableTitle } from "./ViewSwitch.tsx";
import { zoneEdge, ZoneLegend } from "./zones.tsx";

type Props = {
  engine: Engine; teams: Team[]; places: Places; goals: Goal[]; lines: string; before: Outcome[]; after: Outcome[];
  selected: number; onSelect: (team: number) => void; children: ReactNode;
};

const steps = [10, 30, 100, 300, 1000, 3000]; // on the way to 10,000
const pause = 260; // ms between them

export function OddsTable({ engine, teams, places, goals, lines, before, after, selected, onSelect, children }: Props) {
  const [shown, setShown] = useState({ count: 0, outcomes: after });

  // Really simulates more and more seasons, so you see the odds settle down.
  useEffect(() => {
    let left = false;
    (async () => {
      for (const count of animationsOff() ? [] : steps) {
        const outcomes = await engine.ask("odds", lines, count, seed);
        if (left) return;
        setShown({ count, outcomes });
        await new Promise((done) => setTimeout(done, pause));
        if (left) return;
      }
      setShown({ count: seasons, outcomes: after });
    })().catch(() => { if (!left) setShown({ count: seasons, outcomes: after }); }); // the final odds are already here
    return () => { left = true; };
  }, [engine, lines, after]);

  const { count, outcomes } = shown, settled = count === seasons;
  const order = teams.map((_, team) => team).sort((a, b) => outcomes[b].averagePoints - outcomes[a].averagePoints);
  const [title, top, down] = goals;

  return (
    <>
      <TableTitle title="Average table">{children}</TableTitle>
      <p role="status" aria-busy={!settled} className="my-2.5 text-sm md:text-base">{count.toLocaleString("en")} seasons simulated</p>
      <table className="w-full border-collapse">
        <thead className="text-sm text-soft [&_th]:h-10 [&_th]:border-b-2 [&_th]:border-ink [&_th]:px-1 [&_th]:text-right [&_th]:font-medium md:[&_th]:px-3">
          <tr>
            <th className="w-9 md:w-13"><span className="sr-only">Position</span></th>
            <th className="text-left!">Team</th>
            <th>Points</th>
            <th>{title.name}</th>
            <th className="hidden md:table-cell">{top.name}</th>
            <th>Down</th>
            <th className="hidden w-45 text-left! lg:table-cell min-[1400px]:w-62">Where they finish, 1st to {teams.length}th</th>
          </tr>
        </thead>
        <tbody className="[&_td]:h-9.5 [&_td]:border-t [&_td]:border-line [&_td]:px-1 [&_td]:text-right [&_td]:whitespace-nowrap md:[&_td]:px-3">
          {order.map((team, place) => {
            const odds = (goal: Goal) => <Odds now={chance(outcomes[team], goal)} was={settled && after !== before ? chance(before[team], goal) : undefined} good={goal.good} />;
            const { averagePoints, positionOdds } = outcomes[team], most = Math.max(...positionOdds);
            return (
              <tr key={team} data-chosen={team === selected || undefined} className="data-chosen:bg-[#f9fbff]">
                <td className={`text-center! ${zoneEdge(place, teams.length, places)}`}>{place + 1}</td>
                <td className="text-left! font-display text-xs md:text-sm">
                  <button type="button" aria-pressed={team === selected} onClick={() => onSelect(team)} className="h-full w-full text-left leading-tight whitespace-normal hover:underline md:whitespace-nowrap hover:underline-offset-4">{teams[team].name}</button>
                </td>
                <td>{averagePoints.toFixed(1)}</td>
                <td>{odds(title)}</td>
                <td className="hidden md:table-cell">{odds(top)}</td>
                <td>{odds(down)}</td>
                <td className="hidden lg:table-cell">
                  <div role="img" aria-label={`Most likely place: ${positionOdds.indexOf(most) + 1}`} className="flex h-6.5 items-end gap-0.5">
                    {positionOdds.map((odds, i) => <i key={i} className="grow bg-ink" style={{ height: `${(1 + (24 * odds) / most).toFixed(1)}px` }} />)}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ZoneLegend />
    </>
  );
}

// The chance now, and how far your changes moved it. The empty space keeps the numbers lined up.
function Odds({ now, was, good }: { now: number; was?: number; good: boolean }) {
  if (was === undefined) return percent(now);
  const moved = 100 * (now - was), clear = Math.abs(moved) >= 0.25; // smaller moves are mostly noise
  return (
    <>
      {percent(now)}
      <span className={`block text-right text-xs leading-none font-bold md:inline-block md:w-11 md:pl-1.5 md:text-left md:text-[13px] ${moved > 0 === good ? "text-good" : "text-bad"}`}>
        {clear && `${moved > 0 ? "+" : "−"}${Math.abs(moved).toFixed(1)}`}
      </span>
    </>
  );
}
