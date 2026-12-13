# Emberline Wardens — Turn-Based Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/chouuu12/emberline-wardens-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/chouuu12/emberline-wardens-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that plays offline in a desktop
browser from static files. Four wardens — a shield-bearing **Warden**, a
long-range **Archer**, an area-blasting **Pyromancer**, and a fast **Scout** —
hold the Emberline against raiders across three maps: a river crossing, a
shrine to hold for three rounds, and Brakka the Ashen's throne.

## How to play

Serve the `game/` folder with any static server and open `index.html`
(for example `npx serve game`), or open the file in desktop Chrome.

- **Click a hero**, then a **blue tile** to move. **Red-framed tiles** are
  attack range; hover an enemy for the damage preview (damage, hit %, crit %,
  and every terrain modifier by name), click to attack.
- **Q / Ability button**: each hero has one combo tool — Aegis Shield (protect
  an ally), Ember Mark (+50% damage taken), Ember Nova (3×3 blast), Shove
  (push an enemy; shoving into lava or the river hurts).
- **Terrain matters**: forest is cover (−25% to be hit), high ground gives
  +1 range/+2 damage/+10% hit, ruins block ranged shots, rivers and lava are
  impassable hazards.
- **Tab** next hero · **1–4** pick hero · **Space** wait · **E** end turn ·
  **Arrows + Enter** play by keyboard · **R** restart · **M** sound.
- The **turn order** strip shows everyone's initiative; raiders act down it
  on the enemy turn, hunting soft targets and cover.

Each hero may move once and act once per round. Clear all three maps to win;
if all four wardens fall, the campaign is lost.

## Layout

- `main.ts` — Node 22 hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — make.fun dossier library, copied from the kit unchanged
- `game/` — the static game; one module per job under `game/src/`
  (campaign maps, unit classes, board/terrain, combat preview, enemy AI,
  turn order, rendering, input, sound)
- `screenshots/` — four 1280×720 renders of the game's own code
  (`?shot=cover|preview|terrain|victory` poses, fixed seed)

MIT licensed. Built for the make.fun
[best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
bounty.
