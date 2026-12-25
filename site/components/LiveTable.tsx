import { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Places, Team } from "../../build-browser/engine.js";
import type { SeasonPlayer } from "../season/player.ts";
import type { Result, Timeline } from "../season/timeline.ts";
import { zoneEdge, ZoneLegend } from "./zones.tsx";

type Props = { teams: Team[]; places: Places; timeline: Timeline; player: SeasonPlayer; round: number; selected: number; onSelect: (team: number) => void };

const signed = (goals: number) => `${goals > 0 ? "+" : goals < 0 ? "−" : ""}${Math.abs(goals)}`;
const describe = ({ opponent, us, them }: Result, teams: Team[]) =>
  `${us > them ? "Beat" : us < them ? "Lost to" : "Drew with"} ${teams[opponent].name} ${us}-${them}`;

export function LiveTable({ teams, places, timeline, player, round, selected, onSelect }: Props) {
  const rows = useRef<(HTMLTableRowElement | null)[]>([]);
  const now = timeline.places[round], before = timeline.places[Math.max(0, round - 1)];
  const order = teams.map((_, team) => team).sort((a, b) => now[a] - now[b]);

  // React puts the rows in their new order. This slides each one there from its old place.
  useLayoutEffect(() => {
    const slide = () => {
      const left = 1 - player.moment().progress, height = rows.current[0]?.offsetHeight ?? 0;
      rows.current.forEach((row, team) => {
        if (!row) return;
        const climb = before[team] - now[team], y = climb * height * left;
        row.style.transform = y ? `translate3d(0, ${y.toFixed(2)}px, 0)` : "";
        row.cells[0].style.transform = y ? `translate3d(0, ${(-y).toFixed(2)}px, 0)` : ""; // the numbers stay put
        row.style.zIndex = y ? String(teams.length + climb) : ""; // climbers pass in front
        row.toggleAttribute("data-moving", y !== 0);
      });
    };
    slide();
    return player.onMove(slide);
  }, [player, before, now, teams.length]);

  return (
    <>
      <table className="w-full border-separate border-spacing-0">
        <thead className="text-sm text-soft [&_th]:h-10 [&_th]:border-b-2 [&_th]:border-ink [&_th]:px-1.5 [&_th]:font-medium md:[&_th]:px-3 room:[&_th]:px-1.5">
          <tr>
            <th className="w-9 md:w-13"><span className="sr-only">Position</span></th>
            <th className="text-left">Team</th>
            <th className="text-right">Points</th>
            <th className="text-right"><abbr title="Goal difference" className="no-underline">GD</abbr></th>
            <th className="w-20 text-left md:w-28 room:w-21">Run</th>
            <th className="hidden w-80 text-left md:table-cell room:hidden">Latest match</th>
          </tr>
        </thead>
        <tbody>
          {order.map((team, place) => {
            const { points, goalDifference, streak } = timeline.standings[round][team], result = timeline.results[round][team];
            const run = streak >= 3 ? "hot" : streak <= -3 ? "cold" : undefined;
            return (
              <tr key={team} ref={(row) => { rows.current[team] = row; }} data-run={run} data-chosen={team === selected || undefined} className="season-row"
                style={{ "--heat": Math.min(1, Math.max(0, Math.abs(streak) - 1) / 6) } as CSSProperties}>
                <Cell className={`text-center font-bold ${round ? zoneEdge(place, teams.length, places) : ""}`}>{place + 1}</Cell>
                <Cell className="font-display text-xs md:text-sm room:text-[12.5px]">
                  <button type="button" aria-pressed={team === selected} onClick={() => onSelect(team)} className="h-full w-full text-left hover:underline hover:underline-offset-4">{teams[team].name}</button>
                </Cell>
                <Cell className="text-right">{points}</Cell>
                <Cell className="text-right">{signed(goalDifference)}</Cell>
                <Cell>{run && <span className={`px-2 py-px text-[13px] font-bold text-white md:text-sm ${run === "hot" ? "bg-hot" : "bg-cold"}`}>{streak > 0 ? `Won ${streak}` : `Lost ${-streak}`}</span>}</Cell>
                <Cell className="hidden md:table-cell room:hidden">{result && describe(result, teams)}</Cell>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ZoneLegend />
    </>
  );
}

const Cell = ({ className = "", children }: { className?: string; children: React.ReactNode }) => (
  <td className={`h-9.5 border-t border-line px-1.5 whitespace-nowrap md:px-3 room:px-1.5 ${className}`}>{children}</td>
);
