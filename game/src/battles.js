// The campaign's 24 battles across four regions: each picks a map, a facing, an objective and a roster, and a seed varies where the foes stand.
import { MAPS, mapHeights } from './battle-maps.js';
import { mixSeed } from './random.js';

export const REGIONS = [
  { id: 'quarry', name: 'Sunstep Quarry', blurb: 'Sandstone terraces and quarry pits. The raiders came for the lodestone seam.' },
  { id: 'docks', name: 'Copperwake Docks', blurb: 'Piers over deep water: iron sinks, and the Ironbound know it.' },
  { id: 'foundry', name: 'Cinder Foundry', blurb: 'Slag floors and forge pits where the Ironbound are cast, and where they melt.' },
  { id: 'ridge', name: 'Highwire Ridge', blurb: 'Cable bridges over chasms, and the walking cranes that hold the heights.' },
];
export const REGION_COUNT = REGIONS.length;

const H = 'rivet_hound';
const BH = 'bellows_hound';
const CC = 'clank_crawler';
const OB = 'ore_beetle';
const IG = 'iron_golem';
const AG = 'anvil_golem';
const KN = 'ironbound_knight';
const LA = 'ironbound_lancer';
const CR = 'chain_raider';
const RG = 'rivet_gunner';
const SD = 'spark_drone';
const CW = 'copper_wisp';
const CWK = 'crane_walker';
const TW = 'tongs_walker';

/**
 * map: a key of MAPS. mirror: flipped east-west. objective: {type, text, maxRounds, need?}.
 * roster: foe kinds (a boss first). wreck: how many of the map's wreckSpots become enemy pylons.
 */
export const BATTLES = [
  // Sunstep Quarry
  { map: 'sunstep', region: 0, objective: { type: 'rout', text: 'Rout the Ironbound raiders', maxRounds: 12 }, roster: [KN, H, H, CC, IG] },
  { map: 'stairs', region: 0, objective: { type: 'rout', text: 'Clear the quarry stairs', maxRounds: 12 }, roster: [KN, H, H, CC, H] },
  { map: 'pitworks', region: 0, objective: { type: 'hold', text: 'Hold the crane platform for 3 rounds', maxRounds: 10, need: 3 }, roster: [KN, H, IG, CC, H] },
  { map: 'sunstep', mirror: true, name: 'Sunstep Flats', region: 0, objective: { type: 'survive', text: 'Hold out until the end of round 7', maxRounds: 7 }, roster: [IG, H, H, H, CC, KN] },
  { map: 'stairs', mirror: true, name: 'Stair Pylons', region: 0, wreck: 2, objective: { type: 'sabotage', text: 'Wreck both raider pylons', maxRounds: 10 }, roster: [KN, H, CC, H, IG] },
  { map: 'pitworks', mirror: true, name: 'Baron of the Pits', region: 0, boss: true, objective: { type: 'rout', text: 'Bring down Baron Clinker and his guard', maxRounds: 12 }, roster: ['baron_clinker', H, H, KN, CC] },
  // Copperwake Docks
  { map: 'copperwake', region: 1, objective: { type: 'survive', text: 'Hold the dock lift until the end of round 7', maxRounds: 7 }, roster: [IG, H, H, KN, KN, CC] },
  { map: 'craneyard', region: 1, objective: { type: 'escort', text: 'Get the ore cart to the east quay', maxRounds: 10 }, roster: [OB, CR, H, KN, RG] },
  { map: 'tidepier', region: 1, objective: { type: 'sabotage', text: 'Wreck both north pylons', maxRounds: 10 }, roster: [OB, LA, CR, H, RG] },
  { map: 'copperwake', mirror: true, name: 'Copperwake Night', region: 1, objective: { type: 'rout', text: 'Drive the raiders into the harbour', maxRounds: 12 }, roster: [OB, LA, H, CR, RG, KN] },
  { map: 'craneyard', mirror: true, name: 'Crane Yard West', region: 1, objective: { type: 'rout', text: 'Clear the crane yard', maxRounds: 12 }, roster: [LA, OB, CR, RG, H, IG] },
  { map: 'tidepier', mirror: true, name: 'The Rivetmother', region: 1, boss: true, objective: { type: 'rout', text: 'Sink the Rivetmother and her brood', maxRounds: 12 }, roster: ['rivetmother', H, H, CR, LA] },
  // Cinder Foundry
  { map: 'slagfloor', region: 2, objective: { type: 'rout', text: 'Clear the slag floor', maxRounds: 12 }, roster: [AG, BH, BH, SD, CR] },
  { map: 'bellows', region: 2, objective: { type: 'hold', text: 'Hold the bellows dais for 3 rounds', maxRounds: 10, need: 3 }, roster: [AG, BH, SD, LA, RG] },
  { map: 'slagfloor', mirror: true, name: 'Slag Pylons', region: 2, wreck: 2, objective: { type: 'sabotage', text: 'Wreck both foundry pylons', maxRounds: 10 }, roster: [OB, BH, SD, AG, CR] },
  { map: 'bellows', mirror: true, name: 'Bellows Siege', region: 2, objective: { type: 'survive', text: 'Hold out until the end of round 8', maxRounds: 8 }, roster: [AG, BH, BH, SD, SD, LA] },
  { map: 'colossus', region: 2, objective: { type: 'rout', text: 'Clear the furnace steps', maxRounds: 12 }, roster: [AG, BH, OB, SD, RG] },
  { map: 'colossus', mirror: true, name: 'Foundry Colossus', region: 2, boss: true, objective: { type: 'forge', text: 'Melt the Foundry Colossus in its forge', maxRounds: 12 }, roster: ['foundry_colossus', BH, SD, AG] },
  // Highwire Ridge
  { map: 'switchback', region: 3, objective: { type: 'rout', text: 'Take the switchback', maxRounds: 12 }, roster: [CWK, TW, CW, SD, H] },
  { map: 'cablebridge', region: 3, objective: { type: 'escort', text: 'Roll the ore cart over the cable bridge', maxRounds: 10 }, roster: [TW, CW, CR, SD, RG] },
  { map: 'switchback', mirror: true, name: 'Switchback Bridge', region: 3, objective: { type: 'hold', text: 'Hold the bridgehead for 3 rounds', maxRounds: 10, need: 3 }, roster: [TW, CWK, CW, LA, BH] },
  { map: 'cablebridge', mirror: true, name: 'Cable Crossing', region: 3, objective: { type: 'survive', text: 'Hold out until the end of round 8', maxRounds: 8 }, roster: [CWK, TW, CW, CW, SD, LA] },
  { map: 'eyrie', region: 3, wreck: 2, objective: { type: 'sabotage', text: 'Wreck both eyrie pylons', maxRounds: 10 }, roster: [CWK, TW, CW, SD, AG] },
  { map: 'eyrie', mirror: true, name: 'The Tide Engine', region: 3, boss: true, objective: { type: 'rout', text: 'Topple the Tide Engine', maxRounds: 12 }, roster: ['tide_engine', CWK, CW, SD, TW, LA] },
];

export const BATTLE_COUNT = BATTLES.length;

/** The battle's name as the route map and title bar show it. */
export function battleName(index) {
  const b = BATTLES[index];
  return b.name ?? MAPS[b.map].name;
}

const flipRow = (row) => [...row].reverse().join('');

/**
 * Lay out battle number `index` (0-based) for `seed`: a plain plan createBattle can read. The seed
 * picks which of the map's foe spawn tiles the roster takes (a boss always takes slot 0).
 */
export function layoutBattle(index, seed = 1) {
  const b = BATTLES[index % BATTLE_COUNT];
  const map = MAPS[b.map];
  const w = map.rows[0].length;
  const fx = (p) => (b.mirror ? { ...p, x: w - 1 - p.x } : { ...p });
  let rows = b.mirror ? map.rows.map(flipRow) : [...map.rows];
  const heights = b.mirror ? mapHeights(map).map(flipRow) : [...mapHeights(map)];

  // Seeded variant: shuffle the spare spawn slots, keep slot 0 for the leader.
  const holder = { rng: mixSeed(seed, index * 31 + 5) };
  const slots = map.foeSpawns.slice(1);
  for (let i = slots.length - 1; i > 0; i -= 1) {
    holder.rng = (holder.rng + 0x6d2b79f5) >>> 0;
    let t = holder.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const j = (((t ^ (t >>> 14)) >>> 0) % (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  const spawnOrder = [map.foeSpawns[0], ...slots];
  const foes = b.roster.map((kind, i) => ({ kind, ...fx(spawnOrder[i]) }));

  const pylons = [...map.pylons, ...(map.fixedPylons ?? [])].map(fx);
  if (b.objective.type === 'sabotage') {
    if (map.fixedPylons) {
      // The map's own fixed pylons are the targets: live and pulling, until wrecked.
      for (const p of pylons.slice(map.pylons.length)) {
        p.wreck = true;
        p.active = true;
        p.name = p.name.replace('PYLON', 'RAIDER PYLON');
      }
    }
    (map.wreckSpots ?? []).slice(0, b.wreck ?? 0).forEach((spot, i) => {
      pylons.push({ ...fx(spot), name: `RAIDER PYLON ${'AB'[i]}`, active: true, wreck: true });
    });
  }
  // Put the pylon tiles into the terrain rows.
  rows = rows.map((row, y) => [...row].map((ch, x) => (pylons.some((p) => p.x === x && p.y === y) ? 'P' : ch)).join(''));

  const objective = { ...b.objective };
  if (map.zone) objective.zone = map.zone.map(fx);
  if (map.exit) objective.exit = map.exit.map(fx);
  return {
    id: `${b.map}${b.mirror ? '-m' : ''}`,
    index,
    of: BATTLE_COUNT,
    name: battleName(index),
    region: REGIONS[b.region].name,
    regionIndex: b.region,
    boss: b.boss ?? false,
    objective,
    rows,
    heights,
    crewSpawns: map.crew.map(fx),
    foes,
    pylons,
    cart: b.objective.type === 'escort' && map.cart ? fx(map.cart) : null,
    seed,
  };
}
