import { useRef, useState, type FormEvent } from "react";
import type { Outcome, Team } from "../../build-browser/engine.js";
import type { Engine } from "../engine/client.ts";
import { fill, kinds, linesOf, type Change, type Field, type Values } from "../season/changes.ts";
import { chance, percent, type Goal } from "../season/odds.ts";
import { Button } from "./Button.tsx";
import { Matters } from "./Matters.tsx";
import { MovingText } from "./MovingText.tsx";

type Props = {
  engine: Engine; teams: Team[]; goals: Goal[]; rounds: number; before: Outcome[]; after: Outcome[]; changes: Change[]; selected: number;
  onAdd: (change: Change) => Promise<unknown>; onSwitch: (id: number, on: boolean) => Promise<unknown>; onRemove: (id: number) => Promise<unknown>; onReplay: () => void;
};

export function Editor({ engine, teams, goals, rounds, before, after, changes, selected, onAdd, onSwitch, onRemove, onReplay }: Props) {
  const [kind, setKind] = useState(kinds[0]);
  const [chosen, setChosen] = useState<Values>({});
  const [problem, setProblem] = useState("");
  const [switching, setSwitching] = useState<Record<number, boolean>>({}); // ticks the engine is still working on
  const lastId = useRef(0), heading = useRef<HTMLHeadingElement>(null);

  const team = teams[selected].name;
  const about = { team, others: teams.map((other) => other.name).filter((name) => name !== team), rounds };
  const fields = kind.fields(about), values = fill(fields, chosen), written = kind.write(values, about);

  // The engine checks every change. If it turns one down, its reason is shown and nothing changes.
  const attempt = (edit: Promise<unknown>) =>
    edit.then(() => setProblem(""), (error: Error) => setProblem(error.message.replace(/^changes:\d+: /, "")));

  function submit(event: FormEvent): void {
    event.preventDefault();
    void attempt(onAdd({ id: ++lastId.current, team: selected, on: true, ...written }));
  }

  // The tick moves at once, and goes back only if the engine says no.
  async function flip(id: number, on: boolean): Promise<void> {
    setSwitching((all) => ({ ...all, [id]: on }));
    await attempt(onSwitch(id, on));
    setSwitching(({ [id]: _, ...others }) => others);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3.5 pb-5.5">
        <h2 id="team-title" className="font-display text-[22px] leading-tight md:text-3xl"><MovingText text={team} /></h2>
        <dl className="flex flex-wrap gap-x-5.5 gap-y-2.5">
          {goals.map((goal) => {
            const was = percent(chance(before[selected], goal)), now = percent(chance(after[selected], goal));
            return (
              <div key={goal.name}>
                <dt className="text-sm">{goal.name}</dt>
                <dd className="text-[22px] leading-tight font-bold whitespace-nowrap">
                  {was !== now && <s className="mr-1 text-base font-medium opacity-75"><span className="sr-only">was </span>{was}</s>}<MovingText text={now} />
                </dd>
              </div>
            );
          })}
        </dl>
      </div>

      <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 room:grid-cols-1">
        <form onSubmit={submit}>
          <fieldset>
            <legend className="text-[17px] font-bold">Change something</legend>
            <div className="mt-3 mb-5 grid grid-cols-3 gap-1.5">
              {kinds.map((option) => (
                <label key={option.name} className="relative grid min-h-11 cursor-pointer place-items-center border border-soft transition duration-150 hover:bg-white/55 has-checked:border-ink has-checked:bg-ink has-checked:font-bold has-checked:text-mist has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus">
                  <input type="radio" name="kind" checked={option === kind} onChange={() => { setKind(option); setChosen({}); }} className="absolute opacity-0" />
                  {option.name}
                </label>
              ))}
            </div>
          </fieldset>
          {fields.map((field) => (
            <FieldInput key={`${kind.name} ${field.name}`} field={field} value={values[field.name]} onChange={(value) => setChosen({ ...chosen, [field.name]: value })} />
          ))}
          <p className="mt-4.5 mb-2.5 font-semibold">{written.label}</p>
          <p role="alert" className={problem ? "mb-2.5 font-semibold text-bad" : ""}>{problem}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button type="submit" look="main" className="min-h-13 flex-[1_1_200px]">Add change</Button>
            <Button disabled={!changes.length} onClick={onReplay} className="min-h-13! flex-[1_1_200px]">Play the season with these changes</Button>
          </div>
        </form>

        <div>
          <h3 ref={heading} tabIndex={-1} className="text-[17px] font-bold outline-none">Your changes</h3>
          <ul className="mt-2.5 mb-7.5">
            {!changes.length && <li className="border-t border-line py-2 text-soft">Nothing changed yet. Pick a change and add it to see the table move.</li>}
            {changes.map(({ id, team: owner, label, on }) => (
              <li key={id} className="flex items-center justify-between gap-3 border-t border-line py-2">
                <label className="flex cursor-pointer gap-2.5">
                  <input type="checkbox" checked={switching[id] ?? on} onChange={(event) => void flip(id, event.target.checked)} className="mt-0.5 size-4.5 flex-none accent-ink" />
                  <span className={on ? "" : "text-soft"}><b>{teams[owner].name}</b> {label}</span>
                </label>
                {/* The button disappears, so the keyboard moves to the heading instead of being lost. */}
                <Button aria-label={`Remove ${teams[owner].name}: ${label}`} onClick={() => { void attempt(onRemove(id)); heading.current?.focus({ preventScroll: true }); }}>Remove</Button>
              </li>
            ))}
          </ul>
          <Matters engine={engine} teams={teams} goals={goals} lines={linesOf(changes)} selected={selected} />
        </div>
      </div>
    </>
  );
}

function FieldInput({ field, value, onChange }: { field: Field; value: string; onChange: (value: string) => void }) {
  if ("options" in field)
    return (
      <label className="mb-3.5 block">
        <span className="mb-1 block">{field.label}</span>
        <select value={value} onChange={(event) => onChange(event.target.value)} className="min-h-11 w-full border border-soft bg-white/60 px-2.5 hover:border-ink">
          {field.options.map((option) => <option key={option.value} value={option.value}>{option.text}</option>)}
        </select>
      </label>
    );
  return (
    <label className="mb-3.5 block">
      <span className="mb-1 flex justify-between">{field.label}<b>{value}{field.unit}</b></span>
      <input type="range" min={field.min} max={field.max} value={value} aria-valuetext={`${value}${field.unit ?? ""}`} onChange={(event) => onChange(event.target.value)} className="h-6 w-full cursor-pointer accent-ink" />
    </label>
  );
}
