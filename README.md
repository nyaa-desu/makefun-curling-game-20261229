# Kestrel Rink Curling — 4 Ends, 64 Stones, Sweep-Bent Lines, Hammer AI

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/competition/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/nyaa-desu/makefun-curling-game-20261229/rank.svg)](https://make.fun/competition/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/nyaa-desu/makefun-curling-game-20261229/reward.svg)](https://make.fun/competition/best-curling-game-20261228-2125)

A complete curling match on a floodlit outdoor sheet at dusk. You skip Mara Venn's
Teal Kestrels against Ivo Tarn's Amber Otters: 4 ends, 8 stones per team per end,
64 stones in all, hammer throwing last, an extra end if tied.

## Play

Open `game/index.html` in a desktop browser — fully offline, no network, no build step.

- **Aim** with the mouse; the dotted line previews the unswept curl path.
- **Weight** with the mouse wheel or W/S; **curl turn** with A/D (in-turn / out-turn).
- **Call the shot** with 1/2/3: Draw, Guard, or Takeout — judged in the commentary log.
- **Deliver** with Space or the DELIVER button.
- **Sweep** while the stone slides: hold the mouse and wiggle, or hold S. Sweepers
  Pell and Juno brush ahead of the stone, visibly stretching and straightening its
  line and leaving a brush trail on the ice.
- P pauses, M mutes, R restarts.

## What's inside

- Real curling rules: alternating delivery, hammer passes to the team that did not
  score, blank ends keep hammer, hog-line and back-line removal, closest-stone
  scoring (one per stone nearer than the opponent's best), extra end on a tie.
- Physics: friction, curl that grows as the stone slows, sweeping that cuts drag
  and curl, equal-mass elastic stone collisions, spin.
- Ivo Tarn's AI reads the house and simulates candidate draws, guards and takeouts
  with the same physics before choosing, with human-like error; his sweepers work too.
- Synthesized WebAudio: stone rumble, granite clack, brush swish, end bell.
- One art direction: dusk teal ice, amber floodlights, pine silhouettes, painted
  house with four rings, scoreboard with end, hammer, score and stones remaining.
- Screenshot scenes via `?scene=cover|aim|takeout|final`, each a real game state
  rendered by the game's own code.

## Layout

- `game/index.html`, `game/styles.css` — shell
- `game/src/config.js` — sheet, teams, calls
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring, simulation
- `game/src/ai.js` — Ivo's shot selection
- `game/src/render.js` — sheet, house, stones, brush trail, scoreboard, meters
- `game/src/input.js` — mouse/keyboard, sweeping gesture
- `game/src/audio.js` — synthesized sound
- `game/src/main.js` — match flow and screenshot scenes
- `main.ts` — copies `game/` + `screenshots/` to the output and writes `dossier.json`

MIT licensed; see `LICENSE`.
