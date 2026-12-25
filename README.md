# ZONE

A Premier League "what if" simulator: injure a striker, take points away or fix a result, and see how the odds change over 10,000 simulated seasons.

**[Try it live](https://zone-sooty-delta.vercel.app)**. No account needed.

![ZONE on a computer, with the league drawn as a tactics board beside the table](docs/screenshots/desktop.png)

<p>
  <img src="docs/screenshots/grand-prix.png" width="300" alt="The league on a phone, drawn as a car race">
  <img src="docs/screenshots/balloon-race.png" width="300" alt="The league on a phone, drawn as a hot air balloon race">
</p>

The seasons in these pictures are simulated.

## What it does

- Six kinds of change: injury, strength, rest days, pressure, a fixed result, and points added or removed.
- Odds before and after for the title, the top five and relegation.
- Any of the 10,000 seasons played round by round, with a live table and a summary at the end.
- The matches that matter most: which results move a team's chances the furthest.
- Six animated visuals that follow the table: a tactics board, passing game, stadium, grand prix, balloon race and title road.
- Works on phones and with a keyboard, and stops moving for people who ask their device for less motion.

## How it works

The simulation is C++20, compiled to WebAssembly with Emscripten, so it runs in the visitor's browser. The website is Next.js, React, TypeScript and Tailwind CSS. There is no server and no database.

- **Teams become two numbers.** Goals scored and conceded give each team an attack and a defense. This season counts most, last season less, and promoted teams are converted from the Championship (`engine/strength.cpp`).
- **Prepare once, then simulate.** Injuries and short rest are worked out once per match. Each score is then drawn from a Poisson distribution (`engine/simulator.cpp`).
- **Same luck, before and after.** Every match uses exactly two random numbers, so a difference in the odds comes from your change. The same seed gives the same answer on a PC, in a browser, and with any number of threads.
- **Fast.** 10,000 full seasons take about 285 ms on one thread and 24 ms on 16 threads on my PC.
- **Checked against real seasons.** On 1,300 matches it was not tuned on, it picked the right result 51% of the time. Always using the usual home, draw and away rates managed 43%.
- **The page never freezes.** The engine runs on its own thread in the browser (`site/engine/worker.ts`).
- **Tested on every push.** GitHub Actions builds both versions of the engine, checks they give the same answers, and tests the site in Edge and in the browser engine iPhones use.

The effects of short rest and pressure are assumptions, not measurements.

## Run it

You need CMake 3.24, Ninja, a C++20 compiler, Node 26 and [Emscripten](https://emscripten.org) 7.0.5.

Build the engine for the browser, then start the site:

```
emcmake cmake -B build-browser -G Ninja
cmake --build build-browser
cd site
npm install
npm run dev
```

Open http://localhost:3000.

The results in `data/` are made up, so your odds will differ from the live site. The real ones come from [football-data.co.uk](https://www.football-data.co.uk) and are not included.

Not affiliated with the Premier League or any club.
