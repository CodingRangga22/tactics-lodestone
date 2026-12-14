// The Ironbound: iron-shod raiders and clockwork creatures, each a different body plan, attack and brain.

/**
 * body: how render-figures draws it. attack: {name, dmg, range:[min,max]} (Ironbound attacks always
 * land, so an intent is exact). counter: damage dealt back to a melee attacker it survives.
 * brain: reckless (charges the nearest), hunter (the weakest), brute (the nearest, slowly),
 * cautious (refuses tiles the magnet would drag into a hazard). heavy: slides 1 tile less.
 */
export const ENEMIES = {
  rivet_hound: {
    name: 'Rivet Hound',
    body: 'hound',
    hp: 6,
    move: 5,
    iron: true,
    attack: { name: 'Bite', dmg: 3, range: [1, 1] },
    counter: 2,
    brain: 'reckless',
    blurb: 'A clockwork dog of riveted plate. Fast, reckless and light enough to fly at a magnet.',
  },
  clank_crawler: {
    name: 'Clank Crawler',
    body: 'crawler',
    hp: 7,
    move: 3,
    iron: true,
    attack: { name: 'Slag Spit', dmg: 3, range: [2, 4] },
    counter: 0,
    brain: 'hunter',
    blurb: 'Six iron legs and a belly of hot slag it spits at the weakest Stonewright in reach.',
  },
  iron_golem: {
    name: 'Iron Golem',
    body: 'golem',
    hp: 14,
    move: 2,
    iron: true,
    heavy: true,
    attack: { name: 'Slam', dmg: 5, range: [1, 1] },
    counter: 3,
    brain: 'brute',
    blurb: 'A foundry engine on two legs. Heavy: the magnet drags it one tile less.',
  },
  ironbound_knight: {
    name: 'Ironbound Knight',
    body: 'knight',
    hp: 10,
    move: 3,
    iron: true,
    attack: { name: 'Pike', dmg: 4, range: [1, 2] },
    counter: 2,
    brain: 'cautious',
    blurb: 'A raider in full plate who knows the pull: it will not stand where the magnet drags it to its death.',
  },
};

export const ENEMY_IDS = Object.keys(ENEMIES);
export const ENEMY_COUNT = ENEMY_IDS.filter((id) => !ENEMIES[id].boss).length;
export const BOSS_COUNT = ENEMY_IDS.filter((id) => ENEMIES[id].boss).length;
