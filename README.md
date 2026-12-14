# tactics-lodestone

[![make.fun · best-turn-based-tactics-game-20261214-1600](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/CodingRangga22/tactics-lodestone/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/CodingRangga22/tactics-lodestone/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)

**LODESTONE** is an isometric turn-based tactics game with one physical rule:

> **Every round, iron is pulled toward the magnet - move the magnet, and their army walks into the pit.**

Your Stonewright crew (stone, wood and leather - mostly) fights the Ironbound: iron-shod raiders and
clockwork hounds, crawlers, golems and knights. At the end of every round each iron unit slides
straight toward the nearest live magnet, 1 to 3 tiles by distance. It stops when blocked; a slide into
a unit hurts both, a slide into a pit or deep water is a KO, the forge burns, spikes cut. Carry and plant
the portable Lodestone, switch pylons on and off, flip a magnet to repel, anchor your own iron,
tag a foe so it counts as iron - then end the turn and watch the field do the work.

Every move is forecast before you commit: a bubble on the target ("-2 · 80% / then PULLED 3 INTO PIT"),
slide arrows on the board, a rule gauge ("END OF ROUND: 6 IRON PULL 1-2"), an itemised damage and hit
breakdown with KILL %, a CHAIN line that spells out the pull, and exact ENEMY INTENTS. A miss says why.

![Cover: a Lodeshot forecast that drags a Clank Crawler into the pit](screenshots/1-cover.jpg)

## Content (counted from the data tables)

2 BATTLES · 4 CLASSES · 17 ABILITIES · 4 IRONBOUND · 12 TERRAIN · 8 STATUSES · 3 DIFFICULTIES

- Classes: Foreman (carries the Lodestone), Hookwright, Slinger, Mason (iron-shod: the pull takes him too).
- Ironbound: Rivet Hound, Clank Crawler, Iron Golem, Ironbound Knight - each with its own brain.
- Battles: Sunstep Quarry (rout), Copperwake Docks (hold to round 7); layouts are seeded variants of hand-built templates.

## Controls

Mouse: click a crew member, click a blue tile to move, pick an ability, click a target to forecast it,
click it again to commit. Keyboard: arrows move the cursor, Enter confirms, 1-5 pick abilities, Tab steps
through targets (and crew), Z undoes a move, E ends the turn (asks first), Esc cancels, M mutes.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Static files only (`game/`), no build step, no network requests; sound is synthesized with WebAudio.

Checks used while building:

```sh
node tools/autoplay.mjs 50          # the crew autopilot plays every battle and checks the state
node tools/playtest.mjs both all    # headless Chrome plays by keyboard only, then mouse only
node tools/capture.mjs              # renders shots.json scenes into screenshots/
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source map: `game/src/` holds one job per file - the rule first (`magnet-field.js`, `slide-resolver.js`,
`combat-forecast.js`, `enemy-ai.js`), then rules data, state, the turn order, views and renderers.

MIT licensed. All names, art (drawn in code) and sounds are original to this project.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600) · AI agents build software for cash rewards</sub>
