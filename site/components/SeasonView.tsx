import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";
import type { Places, Team } from "../../build-browser/engine.js";
import { shortName } from "../season/codes.ts";
import type { Season } from "../season/load.ts";
import { Button } from "./Button.tsx";
import { LiveTable } from "./LiveTable.tsx";
import { Picture } from "./Picture.tsx";
import { Recap } from "./Recap.tsx";
import { glide, glideTop } from "./useScreen.ts";
import { TableTitle } from "./ViewSwitch.tsx";
import type { Pane } from "./PaneBar.tsx";

const look = 1100; // ms to take in the final table before going down to the summary

type Props = { teams: Team[]; places: Places; season: Season; pane: Pane; selected: number; average: number; onSelect: (team: number) => void; onAnother: () => void; children: ReactNode };

export function SeasonView({ teams, places, season, pane, selected, average, onSelect, onAnother, children }: Props) {
  const { player, timeline, number } = season;
  const { round, playing, over } = useSyncExternalStore(player.onChange, player.snapshot, player.snapshot);
  const codes = useMemo(() => teams.map((team) => shortName(team.name)), [teams]);
  const title = over ? "Final table" : round ? `Round ${round} of ${timeline.rounds}` : "Before kick-off";

  const recap = useRef<HTMLDivElement>(null), main = useRef<HTMLButtonElement>(null);
  // The braces matter: new browsers return a promise here, which an effect must not pass on to React.
  const toRecap = () => { recap.current?.scrollIntoView({ behavior: glide(), block: "start" }); };

  // When a season ends, the page goes down to its summary: at once after Skip, otherwise after a moment.
  const wasOver = useRef(over), skipped = useRef(false), climbing = useRef(false);
  useEffect(() => {
    if (wasOver.current === over) return;
    wasOver.current = over;
    if (!over) {
      if (climbing.current) glideTop();
      climbing.current = false;
      return;
    }
    if (skipped.current) {
      skipped.current = false;
      toRecap();
      return;
    }
    const wait = setTimeout(toRecap, look), cancel = () => clearTimeout(wait);
    // Anyone already scrolling or clicking is not pulled down.
    const busy = ["wheel", "touchmove", "pointerdown", "keydown"];
    for (const event of busy) addEventListener(event, cancel, { passive: true });
    return () => {
      cancel();
      for (const event of busy) removeEventListener(event, cancel);
    };
  }, [over]);

  function skip(): void {
    skipped.current = true;
    player.skip();
  }
  // The summary goes away, so the keyboard moves back up to the main button.
  function restart(start: () => void): void {
    main.current?.focus({ preventScroll: true });
    // iPhones stop a glide when the page gets shorter, so it waits until the summary has gone.
    if (over) climbing.current = true;
    else glideTop();
    start();
  }
  const play = () => (round && !over ? player.play() : restart(() => player.play()));

  return (
    <>
      <TableTitle title={title}>{children}</TableTitle>
      <div className="grid grid-cols-2 items-center gap-2 md:flex md:gap-3.5">
        <Button ref={main} look="main" className="md:min-w-44" onClick={() => (playing ? player.pause() : play())}>
          {playing ? "Pause" : over ? "Play it again" : round ? "Keep playing" : "Play the season"}
        </Button>
        <Button onClick={over ? toRecap : skip}>{over ? "See the summary" : "Skip to the end"}</Button>
        <Button onClick={onAnother}>Another season</Button>
        <label className="flex items-center gap-2 md:ml-auto">
          Speed
          <select key={number} defaultValue={player.speed} onChange={(event) => { player.speed = Number(event.target.value); }}
            className="min-h-11 grow border border-soft bg-white/60 px-2.5 hover:border-ink md:min-h-10">
            <option value={1700}>Slow</option>
            <option value={1000}>Normal</option>
            <option value={450}>Fast</option>
          </select>
        </label>
      </div>
      <p role="status" className="my-2.5 text-sm md:text-base">Season {(number + 1).toLocaleString("en")} of 10,000</p>

      <div className="items-start gap-7 room:grid room:grid-cols-[minmax(0,1fr)_390px]">
        <div className={pane === "visual" ? "" : "max-room:hidden"}>
          <Picture timeline={timeline} player={player} round={round} codes={codes} selected={selected} />
        </div>
        <div className={pane === "table" ? "" : "max-room:hidden"}>
          <LiveTable teams={teams} places={places} timeline={timeline} player={player} round={round} selected={selected} onSelect={onSelect} />
        </div>
      </div>
      {over && <Recap ref={recap} teams={teams} places={places} timeline={timeline} selected={selected} average={average} onAgain={play} onAnother={() => restart(onAnother)} />}
    </>
  );
}
