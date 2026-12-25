import { balloons } from "./balloons.ts";
import { passing } from "./passing.ts";
import { race } from "./race.ts";
import { road } from "./road.ts";
import { stadium } from "./stadium.ts";
import { tactics } from "./tactics.ts";

// Every visual, in the order the picker shows them. To add one, write its file and list it here.
export const visuals = { tactics, passing, stadium, race, balloons, road };
export type VisualName = keyof typeof visuals;
export type { Scene, Visual } from "./shared.ts";
