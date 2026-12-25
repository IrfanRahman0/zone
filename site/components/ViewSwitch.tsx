import { MovingText } from "./MovingText.tsx";

export type View = "season" | "odds";

export const ViewSwitch = ({ view, onView }: { view: View; onView: (view: View) => void }) => (
  <div role="group" aria-label="What the table shows" className="flex w-full border border-soft md:w-auto">
    {([["season", "One season"], ["odds", "10,000 seasons"]] as const).map(([name, text]) => (
      <button key={name} type="button" aria-pressed={view === name} onClick={() => onView(name)}
        className="min-h-11 grow px-4 whitespace-nowrap transition duration-150 not-aria-pressed:hover:bg-white/55 aria-pressed:bg-ink aria-pressed:font-bold aria-pressed:text-mist md:min-h-10">{text}</button>
    ))}
  </div>
);

// The big line at the top of the table, with the switch beside it.
export const TableTitle = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
    <h2 className="font-display text-[22px] leading-tight md:text-3xl"><MovingText text={title} /></h2>
    {children}
  </div>
);
