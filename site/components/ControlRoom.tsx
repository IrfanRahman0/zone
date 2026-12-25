"use client";

import { useEffect, useState } from "react";
import { startEngine } from "../engine/client.ts";
import { anySeason, loadSeason, seasons, seed } from "../season/load.ts";
import { Header } from "./Header.tsx";
import { Workspace, type League } from "./Workspace.tsx";

// Starts the engine and gets everything the page needs before showing it.
export function ControlRoom() {
  const [league, setLeague] = useState<League>();
  const [problem, setProblem] = useState("");

  useEffect(() => {
    const engine = startEngine();
    let closed = false;
    (async () => {
      const [teams, places] = await Promise.all([engine.ask("teams"), engine.ask("places", "")]);
      const [before, season] = await Promise.all([engine.ask("odds", "", seasons, seed), loadSeason(engine, "", anySeason(), teams.length)]);
      if (!closed) setLeague({ engine, teams, places, before, season });
    })().catch((error: Error) => { if (!closed) setProblem(error.message); });
    return () => {
      closed = true;
      engine.close();
    };
  }, []);

  if (league && !problem) return <Workspace league={league} onFail={setProblem} />;
  return (
    <>
      <Header />
      {problem ? <p role="alert" className="font-semibold text-bad">{problem}</p> : <p role="status">Loading the engine</p>}
    </>
  );
}
