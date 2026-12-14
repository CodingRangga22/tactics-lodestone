// The Ironbound: fourteen iron-shod raiders and clockwork creatures on seven body plans, and the four bosses that lead them.

/**
 * body: how render-foes draws it (look: its variant trim). attack: {name, dmg, range:[min,max],
 * effect?} - Ironbound attacks always land, so an intent is exact; effect is a status put on the
 * victim (burning, marked, slowed, stunned) or 'drag' (pulls the victim 1 tile toward the attacker).
 * counter: damage dealt back to a melee attacker it survives. brain: reckless (charges the nearest),
 * hunter (the weakest), brute (the nearest, slowly), cautious (refuses tiles the magnet would drag
 * into a hazard). heavy: slides 1 tile less. armor: takes that much less from every crew blow.
 * nimble: melee attacks on it hit that much less often. flying: hovers over pits, water and slag.
 * iron false: copper, so the magnet never pulls it (tag it first). region: where it first appears.
 */
export const ENEMIES = {
  rivet_hound: {
    name: 'Rivet Hound', body: 'hound', hp: 6, move: 5, iron: true, nimble: 5,
    attack: { name: 'Bite', dmg: 3, range: [1, 1] }, counter: 2, brain: 'reckless', region: 0,
    blurb: 'A clockwork dog of riveted plate. Fast, reckless and light enough to fly at a magnet.',
  },
  bellows_hound: {
    name: 'Bellows Hound', body: 'hound', look: 'ember', hp: 7, move: 5, iron: true, nimble: 5,
    attack: { name: 'Scorch Bite', dmg: 2, range: [1, 1], effect: 'burning' }, counter: 1, brain: 'reckless', region: 2,
    blurb: 'A hound with a firebox for a heart: its bite sets you burning. Shallow water douses it.',
  },
  clank_crawler: {
    name: 'Clank Crawler', body: 'crawler', hp: 7, move: 3, iron: true,
    attack: { name: 'Slag Spit', dmg: 3, range: [2, 4] }, counter: 0, brain: 'hunter', region: 0,
    blurb: 'Six iron legs and a belly of hot slag it spits at the weakest Stonewright in reach.',
  },
  ore_beetle: {
    name: 'Ore Beetle', body: 'crawler', look: 'ore', hp: 10, move: 3, iron: true, heavy: true, armor: 1,
    attack: { name: 'Shell Ram', dmg: 3, range: [1, 1] }, counter: 2, brain: 'brute', region: 1,
    blurb: 'Crusted in raw ore: every blow on it lands 1 lighter, and the magnet drags it 1 tile less.',
  },
  iron_golem: {
    name: 'Iron Golem', body: 'golem', hp: 14, move: 2, iron: true, heavy: true,
    attack: { name: 'Slam', dmg: 5, range: [1, 1] }, counter: 3, brain: 'brute', region: 0,
    blurb: 'A foundry engine on two legs. Heavy: the magnet drags it one tile less.',
  },
  anvil_golem: {
    name: 'Anvil Golem', body: 'golem', look: 'anvil', hp: 16, move: 2, iron: true, heavy: true, armor: 1,
    attack: { name: 'Anvil Drop', dmg: 4, range: [1, 1], effect: 'stunned' }, counter: 2, brain: 'brute', region: 2,
    blurb: 'Wears its anvil as a head and drops it on yours: stunned. Plated: blows land 1 lighter.',
  },
  ironbound_knight: {
    name: 'Ironbound Knight', body: 'knight', hp: 10, move: 3, iron: true,
    attack: { name: 'Pike', dmg: 4, range: [1, 2] }, counter: 2, brain: 'cautious', region: 0,
    blurb: 'A raider in full plate who knows the pull: it will not stand where the magnet drags it to its death.',
  },
  ironbound_lancer: {
    name: 'Ironbound Lancer', body: 'knight', look: 'lancer', hp: 9, move: 4, iron: true,
    attack: { name: 'Lance', dmg: 5, range: [1, 1] }, counter: 1, brain: 'reckless', region: 1,
    blurb: 'Charges straight at the nearest Stonewright, whatever the field says. Make it pay.',
  },
  chain_raider: {
    name: 'Chain Raider', body: 'raider', hp: 8, move: 4, iron: true,
    attack: { name: 'Chain Lash', dmg: 3, range: [1, 2], effect: 'drag' }, counter: 1, brain: 'hunter', region: 1,
    blurb: 'Lashes a chain round you and drags you a tile toward it: mind what lies between.',
  },
  rivet_gunner: {
    name: 'Rivet Gunner', body: 'raider', look: 'gunner', hp: 7, move: 3, iron: true,
    attack: { name: 'Rivet Gun', dmg: 3, range: [2, 5], effect: 'marked' }, counter: 0, brain: 'cautious', region: 1,
    blurb: 'Fires red-hot rivets from range and marks its target for the rest of the pack.',
  },
  spark_drone: {
    name: 'Spark Drone', body: 'drone', hp: 6, move: 5, iron: true, flying: true, jump: 2,
    attack: { name: 'Zap', dmg: 3, range: [1, 3] }, counter: 0, brain: 'reckless', region: 2,
    blurb: 'Hovers over pits and water, so a pull will not drop it. Pull it into a crash instead.',
  },
  copper_wisp: {
    name: 'Copper Wisp', body: 'drone', look: 'copper', hp: 5, move: 5, iron: false, flying: true, jump: 2,
    attack: { name: 'Arc', dmg: 2, range: [1, 3], effect: 'slowed' }, counter: 0, brain: 'hunter', region: 3,
    blurb: 'Copper: the magnet ignores it. Tag it with iron, or knock it down the old way.',
  },
  crane_walker: {
    name: 'Crane Walker', body: 'walker', hp: 12, move: 2, iron: true, heavy: true,
    attack: { name: 'Bolt Lob', dmg: 4, range: [3, 6] }, counter: 0, brain: 'cautious', region: 3,
    blurb: 'A three-legged siege engine that lobs bolts from far off. Close in, or pull it close.',
  },
  tongs_walker: {
    name: 'Tongs Walker', body: 'walker', look: 'tongs', hp: 11, move: 3, iron: true,
    attack: { name: 'Tongs', dmg: 3, range: [1, 1], effect: 'slowed' }, counter: 2, brain: 'brute', region: 3,
    blurb: 'Grips with forge tongs: whoever it holds moves 2 less next turn.',
  },
  // Bosses: drawn larger and crowned. A boss teeters on the brink of a pit or deep water (-3)
  // instead of falling in, but the forge melts it whole.
  baron_clinker: {
    name: 'Baron Clinker', body: 'knight', boss: true, hp: 24, move: 3, iron: true, heavy: true,
    attack: { name: 'Halberd', dmg: 5, range: [1, 2] }, counter: 3, brain: 'cautious', region: 0,
    blurb: 'Lord of the quarry raiders, in plate too broad to fall: break him, or walk him into the forge.',
  },
  rivetmother: {
    name: 'The Rivetmother', body: 'crawler', boss: true, hp: 26, move: 2, iron: true, heavy: true, armor: 1,
    attack: { name: 'Slag Rain', dmg: 4, range: [2, 5] }, counter: 0, brain: 'hunter', region: 1,
    blurb: 'The great crawler of the docks: slag from five tiles off, plate that turns 1 of every blow.',
  },
  foundry_colossus: {
    name: 'Foundry Colossus', body: 'golem', boss: true, look: 'anvil', hp: 32, move: 2, iron: true, heavy: true,
    attack: { name: 'Forge Slam', dmg: 6, range: [1, 1], effect: 'stunned' }, counter: 3, brain: 'brute', region: 2,
    blurb: 'Too big to beat down: pull it into its own forge and let it melt.',
  },
  tide_engine: {
    name: 'The Tide Engine', body: 'walker', boss: true, hp: 34, move: 2, iron: true, heavy: true,
    attack: { name: 'Bolt Barrage', dmg: 5, range: [2, 6] }, counter: 1, brain: 'hunter', region: 3,
    blurb: 'The walking crane that commands the heights. It never stops firing.',
  },
};

export const ENEMY_IDS = Object.keys(ENEMIES);
export const ENEMY_COUNT = ENEMY_IDS.filter((id) => !ENEMIES[id].boss).length;
export const BOSS_COUNT = ENEMY_IDS.filter((id) => ENEMIES[id].boss).length;
