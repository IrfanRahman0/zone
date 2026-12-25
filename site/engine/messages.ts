import type { Simulator } from "../../build-browser/engine.js";

// The C++ functions the page may use. Their types come from the C++ itself.
export type Calls = Pick<Simulator, "teams" | "places" | "replay" | "odds" | "matters">;
export type Name = keyof Calls;
export type Request = { id: number; name: Name; args: unknown[] };
export type Reply = { id: number; value: unknown } | { id: number; error: string };
