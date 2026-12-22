# Aurora Fjord GP

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/gransi981-crypto/make-fun-kart-racer/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/gransi981-crypto/make-fun-kart-racer/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A kart racer under the northern lights, built for the
[make.fun "Make the best kart racer game" bounty](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Eight karts, three laps of a twilight fjord circuit: lantern-lit straights,
a lighthouse bend, pine-forest esses, a drift hairpin and a chequered finish
under the start gantry. You start last on the grid and fight forward.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No network, no build step.

- **Drive:** WASD / arrow keys (hold the mouse button for throttle too)
- **Drift:** hold SHIFT while steering — release to spend the charge as boost
- **Item:** SPACE or click
- **Pause:** P / ESC · **Reset kart:** R

## The race

- 8-kart grid start with countdown lights, lap counter, live position,
  standings tower and a minimap with every kart on it
- 7 AI rivals (Mira, Bjorn, Sable, Otto, Wren, Koda, Vesk) with racing
  lines, peel-dodging, item sense and mild rubber-banding
- Glowing item boxes in five-wide rows; the roulette is position-weighted —
  leaders draw banana peels and frost shields, the back of the pack draws
  seeker rockets and triple boosts
- Drift boost in two charge tiers, boost pads on the fast corners,
  slipstream-style comeback economy, spin-outs, shield saves
- Title screen with laps / rival difficulty / sound options, pause,
  results table with gaps, confetti for the win
- All art is vector-drawn on canvas (aurora ribbons, parallax fjord
  mountains, lighthouses, cabins, snowmen); all sound is synthesised live
  with WebAudio — engine, drift screech, item chimes, countdown, fanfare
  and a quiet synth loop

## Layout

- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `game/` — the playable game (`index.html`, `style.css`, and one module
  per job: `track.js`, `karts.js`, `items.js`, `render.js`, `hud.js`,
  `audio.js`, `main.js`)
- `screenshots/` — four real renders of the game (cover action, grid
  start, final-lap boost, winning finish)
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

MIT licensed; see `LICENSE`.
