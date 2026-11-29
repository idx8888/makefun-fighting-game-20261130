# makefun-fighting-game-20261130

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/idx8888/makefun-fighting-game-20261130/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/idx8888/makefun-fighting-game-20261130/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**ASHES & TIDES** — a two-player fighting game on one keyboard, fought on a lantern-lit pier at dusk. **SABLE, the Ember Fencer** (slim, fast, a needle of a sword: lunges, a diving pin, an ember dart) duels **BORUN, the Tide Warden** (a hulking wall of plate with an anchor for a gauntlet: a launching sweep, a harbour drop, a slow tide-surge orb that eats her dart). Every attack has a height band — high, mid or low — and blocking only works at the right height: hold away for high and mid, crouch for lows. On top of that: chip damage, hitstop, screen shake, input buffering, double-tap dashes, projectile clashes, best-of-three rounds on a 60-second clock, and a CPU opponent when only one player is around. No assets, no dependencies: the fighters, the stage and every sound are drawn and synthesized in code.

Player 1 (SABLE): A/D move, W jump, S crouch · F light · G heavy · H special.
Player 2 (BORUN): arrow keys move/jump/crouch · , light · . heavy · / special.
Press 1 on the title screen for one player against the CPU, 2 (or click) for two players. P pauses, M mutes.

## Run it

```sh
node main.ts                    # build: copies game/ + screenshots/ to /output and writes the dossier
node serve.ts --port 8091       # then open http://localhost:8091/ to play
```

The game itself is `game/index.html` plus the modules in `game/src/` — plain files, no build step, nothing loaded over the network. `main.ts` uses only the Node standard library and is deterministic: two runs write byte-identical output.

## Layout

- `game/src/config.js` — the stage numbers and both fighters' move tables (startup, active, recovery, reach, band, damage, chip, stun, knockback, hitstop for every attack).
- `game/src/input.js` — keyboard input with press edges, plus the scripted pad the screenshot scenes drive.
- `game/src/fighter.js` — one fighter: the state machine, strike and hurt boxes, blocking by height band, buffering, dashes.
- `game/src/combat.js` — the world step: movement, separation, strike resolution, projectiles and their clashes, round settlement.
- `game/src/rounds.js` — the match around the world: title, intros, round wins, the clock, K.O. slow motion, and the CPU pad.
- `game/src/effects.js` — sparks, block shields, dust, damage numbers, screen shake (seeded, so replays match).
- `game/src/audio.js` — synthesized WebAudio effects and the bass-line music loop; no audio files.
- `game/src/render.js` — the dusk pier stage and both fighters, posed from their state every frame; the HUD with its trailing damage ghosts.
- `game/src/shots.js` — the screenshot scenes: real matches staged by script through the same simulation.
- `game/src/main.js` — boot, the fixed-step loop, pause/mute, and the one-frame screenshot mode.
- `main.ts` — the entrypoint: stages `game/` and `screenshots/` into the output and writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged.

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?ref=youdie-tribals&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
