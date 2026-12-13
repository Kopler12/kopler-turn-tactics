# Banner of the Ember Vale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Kopler12/kopler-turn-tactics/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Kopler12/kopler-turn-tactics/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game in the browser: five heroes hold the Ember
Vale against raider bands across three missions — a river ford, a burning
village, and the Ember Warlord's fort hill. Pure static files, no network,
no libraries: every sprite is canvas shapes and every sound is synthesized.

## How to play

- **Click a blue hero** — blue tiles show where they can move (woods and
  hills cost 2 movement). Hover shows the path and its cost.
- **Click a square, then a red-ringed foe** — the damage preview shows exact
  damage, hit chance, crit, splash and counterattack, with the terrain
  reasons behind the numbers. Click the target again (or CONFIRM) to strike.
- **Terrain is the real weapon**: Emberwood +25 evasion, High Hill +15 hit,
  Village +20 evasion and heals, Old Fort +30 evasion, rivers block all but
  the bridge.
- **Classes**: Knight (armoured anchor), Lancer (Charge bonus after moving
  3+ tiles), Archer (range 2–3, helpless up close), Pyromancer (splash
  damage), Cleric (heals allies instead of attacking).
- Raiders act after your whole squad, hunting the wounded and your back
  line. Win a mission by defeating every raider; lose if every hero falls.
- **Keyboard**: arrows/WASD + Enter to play, Tab cycles heroes, E ends the
  turn, Space waits, Esc cancels, R restarts, M mutes.

## Run it

Serve `game/` with any static server and open `index.html`, or just open the
file in desktop Chrome. To produce the make.fun hand-in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/board.js` — terrain, the three maps, pathfinding
- `game/src/units.js` — classes, weapons, roster
- `game/src/combat.js` — damage preview and strike resolution
- `game/src/ai.js` — how raiders pick squares and targets
- `game/src/render.js` — board, silhouettes, overlays, panels
- `game/src/input.js` — mouse and keyboard
- `game/src/audio.js` — procedural WebAudio cues
- `game/src/main.js` — turn flow and campaign state

MIT licensed — see `LICENSE`.
