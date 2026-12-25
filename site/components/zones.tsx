import type { Places } from "../../build-browser/engine.js";

const zones = [
  { name: "Champions League", mark: "bg-ink", edge: "shadow-[inset_4px_0_var(--color-ink)]" },
  { name: "Europa League", mark: "bg-soft", edge: "shadow-[inset_4px_0_var(--color-soft)]" },
  { name: "Conference League", mark: "bg-grass", edge: "shadow-[inset_4px_0_var(--color-grass)]" },
  { name: "Relegated", mark: "bg-bad", edge: "shadow-[inset_4px_0_var(--color-bad)]" },
];

// The colored edge that marks what a place in the table earns.
export function zoneEdge(place: number, count: number, { championsLeague, europaLeague, conferenceLeague, relegated }: Places): string {
  if (place >= count - relegated) return zones[3].edge;
  const ends = [championsLeague, championsLeague + europaLeague, championsLeague + europaLeague + conferenceLeague];
  return zones[ends.findIndex((end) => place < end)]?.edge ?? "";
}

export const ZoneLegend = () => (
  <ul className="mt-3 flex flex-wrap gap-x-5.5 gap-y-1.5 text-sm text-soft">
    {zones.map(({ name, mark }) => <li key={name}><i className={`mr-2 inline-block h-3 w-1 ${mark}`} />{name}</li>)}
  </ul>
);
