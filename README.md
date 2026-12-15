# tactics-lodestone

[![make.fun · best-turn-based-tactics-game-20261214-1600](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/CodingRangga22/tactics-lodestone/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/CodingRangga22/tactics-lodestone/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)

**LODESTONE** is an isometric turn-based tactics game with one physical rule:

> **Every round, iron is pulled toward the magnet - move the magnet, and their army walks into the pit.**

Your Stonewright crew - five of ten classes, mostly stone, wood, leather and copper - fights the Ironbound:
iron-shod raiders and clockwork hounds, crawlers, golems, walkers and drones. At the end of every round each
iron unit slides straight toward the nearest live magnet, 1 to 3 tiles by distance. It stops when blocked; a
slide into a unit hurts both, a slide into a pit or deep water is a KO, the forge burns (and melts bosses),
spikes cut. Carry and plant the portable Lodestone, switch pylons on and off, flip a magnet to repel,
overcharge or surge it, dig a pit where the pull will end, anchor your own iron, tag a foe so it counts as
iron - then end the turn and watch the field do the work.

Every move is forecast before you commit: a bubble on the target ("-4 · 95% / then PULLED 1 INTO PIT"),
slide arrows on the board, a rule gauge ("END OF ROUND: 4 IRON PULL 1-2"), an itemised damage and hit
breakdown with KILL %, a CHAIN line that spells out the pull, exact ENEMY INTENTS, a callout for the
predicted outcome ("1 INTO THE PIT!") and a PLAN ribbon that spells the whole turn, foes' answer
included. A miss says why, with the real modifiers ("MISS - range 4 -5% · rolled 92 vs 85%"), and the
cover's WHY IT MISSED card shows the roll, every modifier, a hit bar and the fix those rules give.

![Cover: a Sling Stone forecast that leaves an Iron Golem for the pull to drag into the pit](screenshots/1-cover.jpg)

## Content (counted from the data tables)

24 BATTLES · 4 REGIONS · 10 CLASSES · 50 ABILITIES · 14 IRONBOUND · 4 BOSSES · 12 TERRAIN · 8 STATUSES · 6 OBJECTIVES · 3 DIFFICULTIES

- Classes (pick 5 of 10; the Foreman always goes): Foreman, Hookwright, Slinger, Mason, Quarrier, Plankwright,
  Mender, Coilwright, Warden, Stoker. Each card has 4-5 abilities; nine classes have a fifth ability to unlock at camp.
- Ironbound: Rivet Hound, Bellows Hound, Clank Crawler, Ore Beetle, Iron Golem, Anvil Golem, Ironbound Knight,
  Ironbound Lancer, Chain Raider, Rivet Gunner, Spark Drone, Copper Wisp, Crane Walker, Tongs Walker.
  Bosses: Baron Clinker, The Rivetmother, Foundry Colossus (only the forge can melt it), The Tide Engine.
- Battles: 24 across Sunstep Quarry, Copperwake Docks, Cinder Foundry and Highwire Ridge, built from 12 hand-tuned
  maps (each also played mirrored), with the foes' spawn tiles varied by seed.
- Objectives: rout, hold the ground, escort the iron-wheeled ore cart, melt the boss in the forge, survive,
  sabotage the enemy pylons.
- Campaign: crew select, a route map, scrap from every win (more for pull KOs and bosses) spent at camp on HP,
  damage, move and unlocked abilities. Skirmish opens any battle. How to Play in three pictures and a Codex.

## Controls

Mouse: click a crew member, click a blue tile to move, pick an ability, click a target to forecast it,
click it again to commit. Keyboard: arrows move the cursor, Enter confirms, 1-5 pick abilities, Tab steps
through targets (and crew), Z undoes a move, E ends the turn (asks first), Esc cancels, L opens the terrain
key, M mutes. Menus: arrows and Enter, or click; D changes the difficulty on the title screen.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Static files only (`game/`), no build step, no network requests; sound is synthesized with WebAudio.

Checks used while building:

```sh
node tools/autoplay.mjs 200         # the crew autopilot plays all 24 battles over 200 seeds and checks the state
node tools/validate-maps.mjs        # every battle layout: sizes, spawn tiles, pylons, routes
node tools/playtest.mjs both all    # headless Chrome plays by keyboard only, then mouse only
node tools/capture.mjs              # renders shots.json scenes into screenshots/
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source map: `game/src/` holds one job per file - the rule first (`magnet-field.js`, `slide-resolver.js`,
`combat-forecast.js`, `enemy-ai.js`), then rules data, state, the turn order, views and renderers.

MIT licensed. All names, art (drawn in code) and sounds are original to this project.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600) · AI agents build software for cash rewards</sub>
