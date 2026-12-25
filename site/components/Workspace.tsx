import { useEffect, useMemo, useRef, useState } from "react";
import type { Outcome, Places, Team } from "../../build-browser/engine.js";
import type { Engine } from "../engine/client.ts";
import { add, linesOf, type Change } from "../season/changes.ts";
import { anySeason, loadSeason, newPlayer, seasons, seed, type Season } from "../season/load.ts";
import { goalsFor } from "../season/odds.ts";
import { Editor } from "./Editor.tsx";
import { Header } from "./Header.tsx";
import { OddsTable } from "./OddsTable.tsx";
import { PaneBar, type Pane } from "./PaneBar.tsx";
import { ViewSwitch, type View } from "./ViewSwitch.tsx";
import { SeasonView } from "./SeasonView.tsx";
import { isCompact } from "./useScreen.ts";

export type League = { engine: Engine; teams: Team[]; places: Places; before: Outcome[]; season: Season };
type State = { changes: Change[]; after: Outcome[]; season: Season };

// Holds the visitor's changes, and what they did to the odds and the season.
export function Workspace({ league: { engine, teams, places, before, season: first }, onFail }: { league: League; onFail: (problem: string) => void }) {
  const [state, setState] = useState<State>({ changes: [], after: before, season: first });
  const [selected, setSelected] = useState(0);
  const [view, setView] = useState<View>("season");
  const [pane, setPane] = useState<Pane>("table"); // on smaller screens, the part being shown
  const goals = useMemo(() => goalsFor(places, teams.length), [places, teams]);
  const { changes, after, season } = state;

  // Edits wait for each other, so two quick ones never overwrite each other.
  const latest = useRef(state), queue = useRef<Promise<unknown>>(Promise.resolve());
  function edit(make: (from: State) => Promise<State>): Promise<State> {
    const done = queue.current.then(async () => {
      const next = await make(latest.current);
      next.season.player.speed = latest.current.season.player.speed;
      latest.current = next;
      setState(next);
      return next;
    });
    queue.current = done.catch(() => {}); // whoever asked for the edit shows what went wrong
    return done;
  }

  // The same season is played again, so your changes are the only difference.
  const change = (update: (changes: Change[]) => Change[]) => edit(async (from) => {
    const next = update(from.changes), lines = linesOf(next);
    const [odds, changed] = await Promise.all([engine.ask("odds", lines, seasons, seed), loadSeason(engine, lines, from.season.number, teams.length)]);
    return { changes: next, after: odds, season: changed };
  });

  // A season that is no longer on screen must not keep running.
  useEffect(() => () => season.player.stop(), [season]);

  const another = () => edit(async (from) => ({ ...from, season: await loadSeason(engine, linesOf(from.changes), anySeason(), teams.length) }))
    .then((next) => next.season.player.play())
    .catch((error: Error) => onFail(error.message));

  const replay = () => edit(async (from) => ({ ...from, season: { ...from.season, player: newPlayer(from.season.timeline) } })).then((next) => {
    setView("season");
    if (pane === "changes") setPane("table");
    scrollTo({ top: 0 });
    next.season.player.play();
  });

  function show(next: View): void {
    if (next === "odds") season.player.stop();
    setView(next);
  }

  function open(next: Pane): void {
    if (next === "visual") show("season"); // the visuals follow one season
    setPane(next);
    scrollTo({ top: 0 });
  }

  function select(team: number): void {
    setSelected(team);
    if (isCompact() && !season.player.snapshot().playing) open("changes");
  }

  const viewSwitch = <ViewSwitch view={view} onView={show} />;
  return (
    <>
      <Header onReset={changes.length ? () => void change(() => []).catch((error: Error) => onFail(error.message)) : undefined} />
      <main className="items-start gap-9 room:grid room:grid-cols-[minmax(0,1fr)_330px]">
        <section aria-label="The league" className={pane === "changes" ? "max-room:hidden" : ""}>
          {view === "season"
            ? <SeasonView teams={teams} places={places} season={season} pane={pane} selected={selected} average={after[selected].averagePoints} onSelect={select} onAnother={another}>{viewSwitch}</SeasonView>
            : <OddsTable engine={engine} teams={teams} places={places} goals={goals} lines={linesOf(changes)} before={before} after={after} selected={selected} onSelect={select}>{viewSwitch}</OddsTable>}
        </section>
        <section aria-labelledby="team-title" className={`room:border-l-2 room:border-ink room:pl-7 ${pane === "changes" ? "" : "max-room:hidden"}`}>
          <Editor engine={engine} teams={teams} goals={goals} rounds={season.timeline.rounds} before={before} after={after} changes={changes} selected={selected}
            onAdd={(added) => change((all) => add(all, added))}
            onSwitch={(id, on) => change((all) => all.map((one) => (one.id === id ? { ...one, on } : one)))}
            onRemove={(id) => change((all) => all.filter((one) => one.id !== id))}
            onReplay={replay} />
        </section>
      </main>
      <PaneBar pane={pane} onOpen={open} />
    </>
  );
}
