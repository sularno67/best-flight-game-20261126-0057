# Ember Isles — Sky Courier

An original 3D flight game that runs offline in a desktop browser from
static files. Fly a bush-mail plane across a volcanic archipelago: thread
sky rings, mind your fuel, and put her down gently on island runways.

## How to play

Serve `game/` with any static server (or `node serve.ts`, then open
http://localhost:8080) and fly with keyboard and mouse:

- **Arrows / WASD** — pitch and bank (banking turns the nose)
- **Shift / Ctrl** — throttle up / down (number keys 0–9 set it, mouse wheel trims it)
- **Drag the mouse** — steer; **R** restart, **P** pause, **Esc** menu

## The three sorties

1. **Ring Run** — thread all 6 glowing sky rings, then land on Home Field. Fast and clean wins.
2. **Island Hop** — land on Coral Strip, then bring her home. Two gentle touchdowns.
3. **Ember Courier** — carry the ember-mail through 4 rings, then land home on a 55% fuel budget.

Flying well is a discipline: climbing bleeds speed, diving gains it back,
and below stall speed the wing gives up and the nose drops. Fuel burns
with throttle, so a sortie is a set of decisions, not just a straight line.
A landing only counts when it is slow, level, aligned and on the strip —
anything else is a crash. A perfect touchdown earns a bonus.

## What is in the game

- A software 3D renderer in plain canvas 2D: chase camera, projected
  terrain mesh over procedural islands, a built-up plane model with a
  spinning prop and navigation lights, glowing rings, drifting clouds.
- A full HUD: altitude (ft), speed (kt), vertical speed, a compass strip,
  an attitude indicator, fuel, hull, throttle and the next objective.
- Procedural sound (WebAudio): engine hum, wind, ring chimes, landing and
  crash cues. No audio assets, no network requests, no libraries.

## Layout

- `game/index.html` — the page; `game/src/main.js` — loop and states
- `game/src/config.js` — tuning; `game/src/world.js` — islands, runways, rings
- `game/src/physics.js` — flight model, fuel, damage, landings
- `game/src/render3d.js` — camera, terrain, plane, rings, sky
- `game/src/hud.js` — instruments; `game/src/missions.js` — the sorties
- `game/src/input.js` — keyboard and mouse; `game/src/audio.js` — sound
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|takeoff|lagoon|landing`)
- `main.ts` — hands the game, screenshots and dossier to `/output`
- `screenshots/` — real renders of the game's own code

## License

MIT — see LICENSE.
