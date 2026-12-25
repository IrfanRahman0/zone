import { useMemo, type Ref } from "react";
import type { Places, Team } from "../../build-browser/engine.js";
import { storyOf } from "../season/story.ts";
import type { Timeline } from "../season/timeline.ts";
import { Button } from "./Button.tsx";
import { MovingText } from "./MovingText.tsx";
import { TeamSeason } from "./TeamSeason.tsx";

type Props = {
  ref: Ref<HTMLDivElement>; teams: Team[]; places: Places; timeline: Timeline; selected: number; average: number;
  onAgain: () => void; onAnother: () => void;
};

// The season summary, below the visual and the table.
export function Recap({ ref, teams, places, timeline, selected, average, onAgain, onAnother }: Props) {
  const story = useMemo(() => storyOf(timeline, teams.map((team) => team.name), places), [timeline, teams, places]);
  return (
    <div ref={ref} role="group" aria-label="Season summary"
      className="mt-11 grid min-h-[92vh] items-start content-start gap-x-12 gap-y-6 border-t-2 border-ink pt-8.5 pb-10 md:grid-cols-[minmax(0,.8fr)_minmax(0,1fr)]">
      <div>
        <div className="mb-7.5 grid gap-4.5 font-display text-[clamp(18px,1.45vw,22px)] leading-[1.4] text-balance">
          {story.map((line, i) => (
            <p key={i} className={i ? "" : "mb-1 text-[clamp(28px,3vw,44px)] leading-tight"}><MovingText text={line} /></p>
          ))}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button look="main" className="min-h-13 flex-[1_1_200px]" onClick={onAgain}>Play it again</Button>
          <Button className="min-h-13! flex-[1_1_200px]" onClick={onAnother}>Another season</Button>
        </div>
      </div>
      <TeamSeason teams={teams} places={places} timeline={timeline} selected={selected} average={average} />
    </div>
  );
}
