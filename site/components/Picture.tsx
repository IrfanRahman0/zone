import { useLayoutEffect, useRef, useState } from "react";
import type { SeasonPlayer } from "../season/player.ts";
import type { Timeline } from "../season/timeline.ts";
import { visuals, type VisualName } from "../visuals/index.ts";
import "../visuals/visuals.css";
import { isCompact, useScreen, useWidth } from "./useScreen.ts";

type Props = { timeline: Timeline; player: SeasonPlayer; round: number; codes: string[]; selected: number };

const names = Object.keys(visuals) as VisualName[];
const named = (name: string): VisualName | undefined => names.find((known) => known === name);

export function Picture({ timeline, player, round, codes, selected }: Props) {
  // The choice is kept in the address, so a link or a reload opens the same visual.
  const [name, setName] = useState<VisualName>(() => named(location.hash.slice(1)) ?? "tactics");
  const visual = visuals[name];
  const [frame, width] = useWidth();
  const still = useRef<SVGSVGElement>(null), moving = useRef<SVGSVGElement>(null);
  const scenery = useRef("");
  const compact = useScreen(isCompact, false), screenHeight = useScreen(() => innerHeight, 900);
  const height = compact ? visual.phoneHeight : Math.min(780, Math.max(540, screenHeight - 270));

  // Draws straight into the page on every frame. React only steps in when something other than time changes.
  useLayoutEffect(() => {
    if (!width) return; // hidden on a phone, behind the table
    const draw = () => {
      const [behind, inFront] = visual.draw({
        round, ...player.moment(), places: timeline.places, standings: timeline.standings, matches: timeline.matches[round], codes, selected, width, height,
      });
      // Built only from numbers and the short names, so nothing unsafe can get in.
      if (behind !== scenery.current) still.current!.innerHTML = scenery.current = behind;
      moving.current!.innerHTML = inFront;
    };
    draw();
    return player.onMove(draw);
  }, [visual, player, timeline, round, codes, selected, width, height]);

  function pick(next: VisualName): void {
    if (next === name) return;
    setName(next);
    history.replaceState(null, "", `#${next}`);
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      frame.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
  }

  return (
    <div>
      <div role="group" aria-label="Choose a visual" className="grid grid-cols-3 border border-soft min-[1400px]:grid-cols-6">
        {names.map((option) => (
          <button key={option} type="button" aria-pressed={option === name} onClick={() => pick(option)}
            className="min-h-11 px-0.5 text-sm whitespace-nowrap transition duration-150 not-aria-pressed:hover:bg-white/55 aria-pressed:bg-ink aria-pressed:font-bold aria-pressed:text-mist room:min-h-10">
            {visuals[option].name}
          </button>
        ))}
      </div>
      <figure className="picture">
        <figcaption className="pt-1.5 pb-3.5 text-[15px] text-soft">{visual.caption}</figcaption>
        {/* Two layers: the scenery stays put while only the front one is redrawn. */}
        <div ref={frame} className="relative" style={{ height }}>
          <svg ref={still} aria-hidden="true" className="absolute inset-0 size-full overflow-visible will-change-transform" />
          <svg ref={moving} aria-hidden="true" className="absolute inset-0 size-full overflow-visible will-change-transform" />
        </div>
      </figure>
    </div>
  );
}
