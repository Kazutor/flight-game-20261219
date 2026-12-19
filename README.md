# Ember Coast Ring Run — 12 rings, 240 s, land on Runway 18

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/Kazutor/flight-game-20261219/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/Kazutor/flight-game-20261219/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

Dawn over the Ember Coast. Twelve glowing rings thread the harbour, the
river mouth, a pine ridge and the snowline, swing past the lighthouse,
and bring you home southbound to a lit runway — on **240 seconds** and
**100 fuel**, in an orange prop plane that stalls below **55 kt** and
shakes itself apart above **190 kt**.

**Ember Coast Ring Run** is a complete flight game: a chase camera (or
cockpit, **C**) over recognisable terrain — sea, beach, river, harbour
town with lit windows, a striped lighthouse with a rotating beam, pine
forest, snow peaks — with the aircraft in frame, a lit instrument panel
(airspeed, artificial horizon, altimeter, compass, fuel, hull, throttle,
gear/flap lamps), and **ALT / SPD / HDG** on the HUD at all times, plus a
compass tape with a target bearing bug and a course minimap.

## The sortie

- **12 rings**, sequential, each named: Harbour Gate → River Mouth →
  Pine Shoulder → Ember Ridge → Snowline → Summit Turn → West Descent →
  River Bend → Lighthouse → Open Sea → Breakwater → Final Approach.
  **1,000 points** a ring plus up to **+500** for a dead-centre thread.
  Miss wide and you circle back — the ring stays lit, the clock doesn't.
- **Energy is the game**: climbing bleeds speed, diving gains it, bank
  turns cost altitude, full throttle burns fuel at triple the idle rate.
  Flaps (**F**) and gear (**G**) trade drag for a slower, safer arrival.
- **The landing is graded S/A/B/C** on touchdown speed (sweet spot
  88 kt), sink rate, centreline offset, gear down and landing south on
  Runway 18 as briefed. Too fast or too hard and you bounce and go
  around; scrape the hills and the hull pays; hit them and the sortie ends.
- Score adds **10/s** of clock left, **20** per fuel unit, **10** per
  hull point, and up to **2,000** for the landing grade.

## How to play

Open `game/index.html` in any desktop browser — no build, no network, no
libraries. Or serve the folder: `npx serve game`.

- **↑↓ / W S** pitch · **←→ / A D** bank · **mouse** steers as a stick
- **Shift / Ctrl** throttle lever · **Space** air brake
- **F** flaps · **G** gear · **C** chase/cockpit camera
- **P** pause · **M** mute · **R** restart · `?seed=N` deterministic
- Engine, ring chimes, stall warble and fanfare are synthesised
  WebAudio — there are no sound files.

## What's inside

- `game/index.html` + `game/src/` — the whole game, one job per file:
  `config.js` (12-ring course, limits, palette), `world.js` (coast/river/
  peaks heightfield, forest, town, clouds), `flight.js` (energy model,
  stall, fuel, ring and landing rules), `render.js` (chase camera,
  terrain mesh, rings, runway lights, aircraft), `hud.js` (ALT/SPD/HDG,
  compass tape, gauges, minimap, cards), `input.js`, `audio.js`,
  `shots.js` (deterministic screenshot states), `main.js` (loop)
- `screenshots/` — 4 real renders: the Snowline ring over coast and
  peaks, the dawn briefing card with course map, the Lighthouse descent
  over the sea, the grade-S touchdown on Runway 18
- `main.ts` + `vendor/makefun-game.ts` — hands the game and dossier in
