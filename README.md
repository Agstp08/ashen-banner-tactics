# ashen-banner-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Agstp08/ashen-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Agstp08/ashen-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ashen Banner Tactics** — an original turn-based tactics game that plays offline in a desktop browser from its own static files. Five Ember Wardens (knight, archer, ember mage, cleric, scout) face the Cinder Host across three battlefields: the Ford of Cinders, the Emberwood, and Ashen Keep, where the Cinder Warlord waits.

Every unit acts once per round in **initiative order** (fastest first, shown in the turn-order queue). Move over terrain that matters — forest and hills grant defence, a hill extends an archer's range, forts heal, ember cracks burn, and the river can only be crossed at the bridges. Each class has a cooldown special (Shield Wall, Piercing Shot, Ember Nova splash, Mend, Dash), combat shows a damage/hit/crit forecast with counterattacks, and the enemy AI picks destinations and targets by expected damage, kills and safety. Mouse and keyboard both play; all art is drawn in code on a canvas and every sound is synthesized with WebAudio — no assets, no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in Chrome. To hand the entry in the way the grader reads it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`, copied from the kit unchanged).

## Controls

- **Mouse:** click a blue tile to move, click a red-ringed enemy to attack; buttons for Attack / Ability / Wait / Undo.
- **Keyboard:** arrows or WASD move the cursor, Enter confirms, Tab cycles targets, Q ability, E wait, Esc cancels, H help, M mute, R restart.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/config.js` — classes, terrain and the three maps.
- `game/src/world.js` — rules: Dijkstra movement, combat maths, abilities, enemy AI.
- `game/src/render.js` — canvas drawing: board, units, turn order, unit card, forecast, log.
- `game/src/main.js` — input, turn flow, enemy phase, staged screenshot states (`?shot=board|select|battle|victory`).
- `game/src/audio.js` — synthesized sound effects.
- `screenshots/` — four real renders of the game (opening board, move highlight, mid-battle forecast, victory).
- `main.ts` / `serve.ts` — dossier entrypoint and local static server (Node 22).

MIT licensed; see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
