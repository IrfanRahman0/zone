import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Places, Team } from "../../build-browser/engine.js";
import { capital, nth, seasonOf } from "../season/story.ts";
import type { Timeline } from "../season/timeline.ts";
import { useWidth } from "./useScreen.ts";

type Props = { teams: Team[]; places: Places; timeline: Timeline; selected: number; average: number };

const top = 18, tall = 200; // the lines for first and last place
const strong = "fill-ink font-bold [paint-order:stroke] stroke-row stroke-4";
const faint = "text-[11px] [paint-order:stroke] stroke-row stroke-4";

// The chosen team's season: its place after every round, and every result.
export function TeamSeason({ teams, places, timeline, selected, average }: Props) {
  const [box, width] = useWidth();
  const [pointed, setPointed] = useState(-1); // the round under the mouse, from 0
  const { rounds } = timeline, name = teams[selected].name, last = teams.length;
  const { line, matches, best, worst, final, points, record } = useMemo(
    () => seasonOf(timeline, teams.map((team) => team.name), selected), [timeline, teams, selected]);

  const left = 42, right = width - 46, step = (right - left) / (rounds - 1);
  const x = (round: number) => left + round * step, y = (place: number) => top + ((place - 1) / (last - 1)) * tall;
  const path = `M${line.map((place, i) => `${x(i).toFixed(1)} ${y(place).toFixed(1)}`).join("L")}`;
  const band = (from: number, to: number) => `M${left} ${y(from - 0.5)}H${right}V${y(to + 0.5)}H${left}Z`;
  const bars = (outcome: string, from: number, to: number) =>
    matches.map((match, i) => (match.outcome === outcome ? `M${x(i).toFixed(1)} ${from}V${to}` : "")).join("");
  const marked = [1, ...Array.from({ length: Math.floor(last / 5) }, (_, i) => 5 * (i + 1))];
  const inside = (round: number) => Math.max(0, Math.min(rounds - 1, round));

  // A zone name goes to whichever end of the graph the line leaves free.
  const free = (round: number, place: number) => Math.abs(line[round] - place) + Math.abs(line[Math.abs(round - 3)] - place);
  const zoneName = (words: string, place: number, at: number) => {
    const start = free(0, place) > free(rounds - 1, place);
    return <text x={start ? left + 5 : right - 5} y={at} className={`${faint} ${start ? "[text-anchor:start]" : "[text-anchor:end]"}`}>{words}</text>;
  };

  const follow = (event: PointerEvent<SVGSVGElement>) =>
    setPointed(inside(Math.round((event.clientX - event.currentTarget.getBoundingClientRect().left - left) / step)));
  function nudge(event: KeyboardEvent): void {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    setPointed(inside(pointed + by));
  }

  // Marks the best and worst moments, unless the season ended there.
  const moment = (words: string, place: number, below: number) => place !== final && (
    <>
      <circle cx={x(line.indexOf(place))} cy={y(place)} r="4" className="fill-paper stroke-ink stroke-2" />
      <text x={Math.min(right - 34, Math.max(left + 34, x(line.indexOf(place))))} y={y(place) + below} className={strong}>{words}: {nth(place)}</text>
    </>
  );

  return (
    <div ref={box} className="grid min-w-0 gap-2.5">
      <h3 className="text-[17px] font-bold">{name}'s season</h3>
      <p>Finished {nth(final)} with {points} points: {record}. Their average over 10,000 seasons is {average.toFixed(1)} points.</p>
      {width > 0 && (
        <svg viewBox={`0 0 ${width} 312`} tabIndex={0} role="img"
          aria-label={`${name}'s league position after each round. Best ${nth(best)}, worst ${nth(worst)}, finished ${nth(final)}. Every round is listed below.`}
          onPointerMove={follow} onPointerDown={follow} onPointerLeave={(event) => { if (event.pointerType === "mouse") setPointed(-1); }} onKeyDown={nudge}
          className="block w-full cursor-crosshair touch-pan-y fill-ink/85 text-xs font-medium [text-anchor:middle]">
          <path d={band(1, places.championsLeague)} className="fill-grass/38" />
          <path d={band(last - places.relegated + 1, last)} className="fill-hot/13" />
          <path d={marked.map((place) => `M${left} ${y(place)}H${right}`).join("")} className="stroke-ink/10" />
          <path d={`${path}L${right} ${y(last + 0.5)}H${left}Z`} className="fill-ink/7" />
          <path d={path} className="fill-none stroke-ink stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round]" />
          <g className="[text-anchor:end]">
            {marked.map((place) => <text key={place} x={left - 9} y={y(place) + 4}>{nth(place)}</text>)}
            <text x={left - 9} y="256">Won</text>
            <text x={left - 9} y="276">Lost</text>
          </g>
          {zoneName(`Top ${places.championsLeague}`, places.championsLeague, y(places.championsLeague) + 1)}
          {zoneName("Going down", last, y(last) - 3)}
          {moment("Best", best, -9)}
          {moment("Worst", worst, 18)}
          <circle cx={right} cy={y(final)} r="6" className="fill-ink stroke-paper stroke-2" />
          <text x={right + 12} y={y(final) + 5} className={`text-[15px] [text-anchor:start] ${strong}`}>{nth(final)}</text>
          <g className="fill-none stroke-5">
            <path d={bars("won", 260, 247)} className="stroke-hot" />
            <path d={bars("drawn", 260, 264)} className="stroke-soft" />
            <path d={bars("lost", 264, 277)} className="stroke-cold" />
          </g>
          {[1, 10, 20, 30, rounds].map((round) => <text key={round} x={x(round - 1)} y="306">{round === 1 ? "Round 1" : round}</text>)}
          {pointed >= 0 && (
            <g transform={`translate(${x(pointed).toFixed(1)} 0)`}>
              <path d="M0 10V282" className="stroke-ink [stroke-dasharray:3_3]" />
              <circle cy={y(line[pointed])} r="5" className="fill-wave-red stroke-paper stroke-2" />
            </g>
          )}
        </svg>
      )}
      <p aria-live="polite" className="min-h-[1.45em]">
        {pointed < 0 ? "Move across the graph to see each round." : <><b>Round {pointed + 1}: {nth(line[pointed])}.</b> {capital(matches[pointed].text)}</>}
      </p>
      <details>
        <summary className="cursor-pointer py-2.5 font-semibold">Every result</summary>
        <ol className="list-decimal pl-8 text-sm [columns:2_220px]">
          {matches.map(({ text }, i) => <li key={i}>{capital(text)}, now {nth(line[i])}</li>)}
        </ol>
      </details>
    </div>
  );
}
