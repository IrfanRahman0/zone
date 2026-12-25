import { siteName } from "../site.ts";
import { Button } from "./Button.tsx";
import { MovingText } from "./MovingText.tsx";

export const Header = ({ onReset }: { onReset?: () => void }) => (
  <header className="-mx-3.5 flex items-center gap-5 px-3.5 py-4 md:-mx-6 md:px-6 md:py-6.5 pinned:sticky pinned:top-0 pinned:z-40 pinned:mb-3 pinned:h-16 pinned:border-b pinned:border-line pinned:bg-mist pinned:py-0">
    <h1 className="mr-auto font-display text-xl tracking-[.1em] whitespace-nowrap md:text-3xl md:tracking-[.22em]">
      <MovingText text={siteName} written />
    </h1>
    <p className="hidden text-soft md:block">Premier League 2026-27</p>
    <Button disabled={!onReset} onClick={onReset}>Reset all</Button>
  </header>
);
