// The six kinds of change a visitor can make. Each one only writes a line of text for the
// C++ engine, which checks it and does all the maths.
export type Values = Record<string, string>;
export type Change = { id: number; team: number; line: string; label: string; replaces?: string; on: boolean };
export type Field =
  | { name: string; label: string; min: number; max: number; value: number; unit?: string }
  | { name: string; label: string; options: { value: string; text: string }[] };
type About = { team: string; others: string[]; rounds: number };
type Written = Pick<Change, "line" | "label" | "replaces">;
export type Kind = { name: string; fields: (about: About) => Field[]; write: (values: Values, about: About) => Written };

const side: Field = { name: "part", label: "Which side", options: [{ value: "attack", text: "Attack" }, { value: "defense", text: "Defense" }] };
const roundFields = (from: number, to: number, rounds: number): Field[] => [
  { name: "from", label: "From round", min: 1, max: rounds, value: Math.min(from, rounds) },
  { name: "to", label: "To round", min: 1, max: rounds, value: Math.min(to, rounds) },
];
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// "10% better" means scoring more, or conceding less.
const multiplier = (part: string, better: number) => (1 + (part === "attack" ? better : -better) / 100).toFixed(2);

// The two rounds work in either order.
function span({ from, to }: Values) {
  const [first, last] = [Number(from), Number(to)].sort((a, b) => a - b);
  return { line: `${first}, ${last}`, label: first === last ? `round ${first}` : `rounds ${first} to ${last}` };
}

export const kinds: Kind[] = [
  {
    name: "Injury",
    fields: ({ rounds }) => [side, ...roundFields(20, 27, rounds), { name: "size", label: "How much weaker", min: 5, max: 50, value: 15, unit: "%" }],
    write: (v, { team }) => ({
      line: `injury, ${team}, ${span(v).line}, ${v.part}, ${multiplier(v.part, -Number(v.size))}`,
      label: `Injury: ${v.part} ${v.size}% weaker, ${span(v).label}`,
    }),
  },
  {
    name: "Strength",
    fields: () => [side, { name: "size", label: "Better or worse", min: -50, max: 50, value: -10, unit: "%" }],
    write: (v, { team }) => ({
      line: `strength, ${team}, ${v.part}, ${multiplier(v.part, Number(v.size))}`,
      label: `${v.part === "attack" ? "Attack" : "Defense"} ${Math.abs(Number(v.size))}% ${Number(v.size) < 0 ? "worse" : "better"} all season`,
    }),
  },
  {
    name: "Rest",
    fields: ({ rounds }) => [...roundFields(10, 16, rounds), { name: "days", label: "Days between matches", min: 2, max: 7, value: 3 }],
    write: (v, { team }) => ({ line: `rest, ${team}, ${span(v).line}, ${v.days}`, label: `${v.days} days' rest, ${span(v).label}` }),
  },
  {
    name: "Pressure",
    fields: () => [{ name: "level", label: "Pressure", min: 0, max: 100, value: 80, unit: "%" }],
    write: (v, { team }) => ({
      line: `pressure, ${team}, ${(Number(v.level) / 100).toFixed(2)}`,
      label: `Pressure at ${v.level}%`,
      replaces: `pressure, ${team}`,
    }),
  },
  {
    name: "Result",
    fields: ({ team, others }) => [
      { name: "other", label: "Opponent", options: others.map((name) => ({ value: name, text: name })) },
      { name: "side", label: "Where", options: [{ value: "home", text: "At home" }, { value: "away", text: "Away" }] },
      { name: "ours", label: `${team} goals`, min: 0, max: 9, value: 0 },
      { name: "theirs", label: "Opponent goals", min: 0, max: 9, value: 1 },
    ],
    write: ({ other, side, ours, theirs }, { team }) => {
      const [home, away, homeGoals, awayGoals] = side === "home" ? [team, other, ours, theirs] : [other, team, theirs, ours];
      const match = `result, ${home}, ${away}`;
      return { line: `${match}, ${homeGoals}, ${awayGoals}`, label: `${home} ${homeGoals}-${awayGoals} ${away}`, replaces: match };
    },
  },
  {
    name: "Points",
    fields: () => [{ name: "points", label: "Points to add or take away", min: -20, max: 20, value: -6 }],
    write: (v, { team }) => ({
      line: `points, ${team}, ${v.points}`,
      label: `${Number(v.points) < 0 ? "Lose" : "Gain"} ${plural(Math.abs(Number(v.points)), "point")}`,
    }),
  },
];

// Keeps what the visitor chose where it still fits, and fills in the rest.
export const fill = (fields: Field[], chosen: Values): Values =>
  Object.fromEntries(fields.map((field) => {
    const value = chosen[field.name];
    if ("options" in field) return [field.name, field.options.some((option) => option.value === value) ? value : field.options[0].value];
    return [field.name, value ?? String(field.value)];
  }));

// A match has one result and a team has one pressure, so a new one takes the old one's place.
export const add = (changes: Change[], change: Change): Change[] =>
  [...changes.filter((old) => !change.replaces || old.replaces !== change.replaces), change];

// What the engine reads.
export const linesOf = (changes: Change[]) => changes.filter((change) => change.on).map((change) => change.line).join("\n");
