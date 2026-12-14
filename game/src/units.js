// Units on the board: making them from class or enemy data, finding them, damaging, healing and knocking them out.
import { CLASSES } from './classes.js';
import { ENEMIES } from './enemies.js';

/** Make a crew unit of a class, standing at (x, y). */
export function makeCrewUnit(id, classId, name, x, y, bonus = {}) {
  const cls = CLASSES[classId];
  return {
    id,
    side: 'crew',
    kind: classId,
    name,
    title: cls.name,
    x,
    y,
    hp: cls.hp + (bonus.hp ?? 0),
    maxHp: cls.hp + (bonus.hp ?? 0),
    move: cls.move + (bonus.move ?? 0),
    jump: cls.jump ?? 1,
    iron: cls.iron,
    heavy: cls.heavy ?? false,
    dmgBonus: bonus.dmg ?? 0,
    abilities: [...cls.abilities, ...(bonus.extra ?? [])],
    status: {},
    moved: false,
    acted: false,
    ko: false,
    koWhy: '',
  };
}

/** The escort battles' iron-wheeled ore cart: it rolls itself, and the magnet pulls it like any iron. */
export function makeCartUnit(x, y, hp = 14) {
  return {
    id: 'cart', side: 'cart', kind: 'cart', cart: true, name: 'Ore Cart', title: 'ESCORT', x, y, hp, maxHp: hp,
    move: 2, jump: 1, iron: true, heavy: true, flying: false, boss: false, dmgBonus: 0, abilities: [], status: {},
    moved: true, acted: true, ko: false, koWhy: '',
  };
}

/** Make an Ironbound unit of an enemy kind, standing at (x, y). */
export function makeFoeUnit(id, kindId, x, y, scale = {}) {
  const def = ENEMIES[kindId];
  const hp = Math.max(1, Math.round(def.hp * (scale.hp ?? 1)));
  return {
    id,
    side: 'foe',
    kind: kindId,
    name: def.name,
    title: def.boss ? 'BOSS' : 'Ironbound',
    x,
    y,
    hp,
    maxHp: hp,
    move: def.move,
    jump: def.jump ?? 1,
    iron: def.iron,
    heavy: def.heavy ?? false,
    flying: def.flying ?? false,
    boss: def.boss ?? false,
    dmgBonus: scale.dmg ?? 0,
    abilities: [],
    status: {},
    moved: false,
    acted: false,
    ko: false,
    koWhy: '',
  };
}

export function isAlive(unit) {
  return unit && !unit.ko;
}

/** The live unit standing on (x, y), or null. */
export function unitAt(state, x, y) {
  for (const unit of state.units) if (!unit.ko && unit.x === x && unit.y === y) return unit;
  return null;
}

export function unitById(state, id) {
  return state.units.find((unit) => unit.id === id) ?? null;
}

export function liveUnits(state, side) {
  return state.units.filter((unit) => !unit.ko && (side === undefined || unit.side === side));
}

/** Short label used in the log and the forecast: "MARA" or "RIVET HOUND". */
export function unitLabel(unit) {
  return unit.side === 'crew' ? unit.name.toUpperCase() : unit.name.toUpperCase();
}

/**
 * Take `amount` hit points from a unit (never below 0). Returns {dealt, ko}. A knocked-out unit
 * leaves the board; a carried Lodestone drops where the carrier stood, if that tile can hold it.
 */
export function damageUnit(state, unit, amount, why) {
  if (unit.ko || amount <= 0) return { dealt: 0, ko: false };
  // In a forge battle the boss cannot be beaten down: blows stop at 1 HP, only the forge melts it.
  const shrugs = state.objective?.type === 'forge' && unit.boss && why !== 'forge';
  const dealt = Math.min(shrugs ? unit.hp - 1 : unit.hp, amount);
  if (dealt <= 0) return { dealt: 0, ko: false };
  unit.hp -= dealt;
  if (unit.hp <= 0) {
    knockOut(state, unit, why);
    return { dealt, ko: true };
  }
  return { dealt, ko: false };
}

/** Remove a unit from play (a fall, a sinking or 0 HP). */
export function knockOut(state, unit, why) {
  if (unit.ko) return;
  unit.hp = 0;
  unit.ko = true;
  unit.koWhy = why;
  const lode = state.lodestone;
  if (lode && lode.carrier === unit.id) {
    // A dropped Lodestone is still a magnet: it lands where the carrier stood, unless that was a hole.
    lode.carrier = null;
    lode.x = unit.x;
    lode.y = unit.y;
    lode.lost = why === 'fell' || why === 'sank';
    lode.active = !lode.lost;
  }
  if (unit.side !== 'cart') state.stats[unit.side === 'crew' ? 'crewLost' : 'foesDown'] += 1;
  if (why === 'fell' || why === 'sank' || why === 'forge') state.stats.terrainKills += unit.side === 'foe' ? 1 : 0;
}

export function healUnit(unit, amount) {
  if (unit.ko) return 0;
  const healed = Math.min(unit.maxHp - unit.hp, amount);
  unit.hp += healed;
  return healed;
}
