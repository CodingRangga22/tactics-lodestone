// Every crew ability as data, which tiles each may target, and how each one changes the board when used.
import { TERRAIN, manhattan, setTerrain, tileAt, inBounds } from './board-terrain.js';
import { hitChance, damageRange, missReason } from './combat-math.js';
import { ENEMIES } from './enemies.js';
import { allMagnets, magnetAt } from './magnet-field.js';
import { nextRandom, randomInt } from './random.js';
import { travel } from './slide-resolver.js';
import { addStatus } from './statuses.js';
import { damageUnit, healUnit, unitAt, unitById, unitLabel } from './units.js';

/**
 * kind: what it does (strike, shove, hook, status, plant, lift, flip, switch, terrain, heal).
 * target: foe | unit | ally | self | empty | magnet | pylon | lodestone. range: [min, max] Manhattan.
 * line: target must share a row or column. dmg: [min, max]. hit: base % (absent = sure).
 * status: {id, rounds} put on the target. icon: the glyph render-ui draws on the card.
 */
export const ABILITIES = {
  sledge:   { name: 'Sledge',          kind: 'strike', target: 'foe', range: [1, 1], dmg: [3, 5], hit: 95, icon: 'hammer', desc: 'Melee blow.' },
  plant:    { name: 'Plant Lodestone', kind: 'plant', target: 'empty', range: [1, 1], icon: 'magnet', desc: 'Set the Lodestone down: from now on it pulls iron.' },
  lift:     { name: 'Lift Lodestone',  kind: 'lift', target: 'lodestone', range: [1, 1], icon: 'lift', desc: 'Pick the Lodestone up: it stops pulling while carried.' },
  flip:     { name: 'Flip Polarity',   kind: 'flip', target: 'magnet', range: [1, 5], icon: 'flip', desc: 'A magnet in range repels instead of pulls (or back).' },
  switch:   { name: 'Throw Switch',    kind: 'switch', target: 'pylon', range: [1, 2], icon: 'lever', desc: 'Turn a pylon on or off.' },
  hook:     { name: 'Hook Pull',       kind: 'hook', target: 'foe', range: [2, 4], line: true, dmg: [1, 1], hit: 90, ranged: true, icon: 'hook', desc: 'Drag a foe along the line to you, over whatever lies between.' },
  tag:      { name: 'Iron Tag',        kind: 'status', target: 'unit', range: [1, 4], hit: 90, ranged: true, status: { id: 'tagged', rounds: 2 }, icon: 'tag', desc: 'Target counts as iron and slides 1 further for 2 rounds.' },
  chisel:   { name: 'Chisel Jab',      kind: 'strike', target: 'foe', range: [1, 1], dmg: [2, 4], hit: 95, status: { id: 'marked', rounds: 2 }, icon: 'chisel', desc: 'Melee jab that marks the foe (+15% to hit it).' },
  anchor:   { name: 'Anchor Line',     kind: 'status', target: 'ally', range: [0, 3], status: { id: 'anchored', rounds: 2 }, icon: 'anchor', desc: 'Stake an ally (or yourself) down: no slide for 2 rounds.' },
  sling:    { name: 'Sling Stone',     kind: 'strike', target: 'foe', range: [2, 5], dmg: [3, 5], hit: 85, ranged: true, icon: 'stone', desc: 'Ranged stone. Height helps, distance hurts.' },
  lodeshot: { name: 'Lodeshot',        kind: 'strike', target: 'foe', range: [2, 4], dmg: [1, 2], hit: 85, ranged: true, status: { id: 'tagged', rounds: 1 }, icon: 'tag', desc: 'An iron pellet: the target slides 1 further this round.' },
  hobble:   { name: 'Hobble Shot',     kind: 'strike', target: 'foe', range: [2, 4], dmg: [1, 2], hit: 85, ranged: true, status: { id: 'slowed', rounds: 2 }, icon: 'snare', desc: 'Leg shot: target moves 2 less for 2 rounds.' },
  spot:     { name: "Spotter's Mark",  kind: 'status', target: 'foe', range: [1, 6], status: { id: 'marked', rounds: 2 }, icon: 'eye', desc: 'Mark a foe: every attack on it hits 15% more often.' },
  maul:     { name: 'Maul',            kind: 'strike', target: 'foe', range: [1, 1], dmg: [4, 6], hit: 90, icon: 'hammer', desc: 'Heavy melee blow.' },
  shove:    { name: 'Shove',           kind: 'shove', target: 'unit', range: [1, 1], dmg: [1, 1], icon: 'push', desc: 'Push an adjacent unit 1 tile: into a pit, water or another unit.' },
  rubble:   { name: 'Raise Rubble',    kind: 'terrain', target: 'empty', range: [1, 3], terrain: 'rubble', icon: 'rubble', desc: 'Heave up a rubble block: it stops a slide (crash -2).' },
  brace:    { name: 'Brace',           kind: 'status', target: 'self', range: [0, 0], status: { id: 'braced', rounds: 1 }, icon: 'brace', desc: 'Dig in: no slide this round and take 2 less damage.' },
};

export const ABILITY_IDS = Object.keys(ABILITIES);
export const ABILITY_COUNT = ABILITY_IDS.length;

/** Why an ability cannot be used right now ('' when it can). */
export function abilityBlocker(state, user, abId) {
  const ab = ABILITIES[abId];
  const lode = state.lodestone;
  if (user.acted) return 'already acted';
  if (ab.kind === 'plant' && (!lode || lode.carrier !== user.id)) return 'not carrying the Lodestone';
  if (ab.kind === 'lift' && (!lode || lode.carrier !== null || lode.lost)) return lode && lode.carrier === user.id ? 'already carrying it' : 'Lodestone not on the board';
  return '';
}

function inRange(ab, user, x, y) {
  const d = manhattan(user.x, user.y, x, y);
  if (d < ab.range[0] || d > ab.range[1]) return false;
  if (ab.line && user.x !== x && user.y !== y) return false;
  return true;
}

/** For line abilities: no unit or blocking terrain strictly between user and (x, y). */
function lineClear(state, user, x, y) {
  const dx = Math.sign(x - user.x);
  const dy = Math.sign(y - user.y);
  let cx = user.x + dx;
  let cy = user.y + dy;
  while (cx !== x || cy !== y) {
    if (unitAt(state, cx, cy) || magnetAt(state, cx, cy)) return false;
    if (TERRAIN[tileAt(state, cx, cy).t].slide === 'block') return false;
    cx += dx;
    cy += dy;
  }
  return true;
}

/** Every legal target of `abId` for `user`, as [{x, y, unitId?, magnetId?}]. */
export function abilityTargets(state, user, abId) {
  const ab = ABILITIES[abId];
  if (abilityBlocker(state, user, abId)) return [];
  const out = [];
  if (ab.target === 'self') return [{ x: user.x, y: user.y, unitId: user.id }];
  if (['foe', 'unit', 'ally'].includes(ab.target)) {
    for (const u of state.units) {
      if (u.ko) continue;
      if (ab.target === 'foe' && u.side === user.side) continue;
      if (ab.target === 'ally' && u.side !== user.side) continue;
      if (ab.target === 'unit' && u === user) continue;
      if (!inRange(ab, user, u.x, u.y)) continue;
      if (ab.line && !lineClear(state, user, u.x, u.y)) continue;
      out.push({ x: u.x, y: u.y, unitId: u.id });
    }
    return out;
  }
  if (ab.target === 'empty') {
    for (let y = 0; y < state.h; y += 1) {
      for (let x = 0; x < state.w; x += 1) {
        if (!inRange(ab, user, x, y)) continue;
        const tile = tileAt(state, x, y);
        if (!TERRAIN[tile.t].walk || unitAt(state, x, y) || magnetAt(state, x, y)) continue;
        out.push({ x, y });
      }
    }
    return out;
  }
  if (ab.target === 'magnet' || ab.target === 'pylon' || ab.target === 'lodestone') {
    const pool = ab.target === 'pylon' ? state.magnets : ab.target === 'lodestone' ? allMagnets(state).filter((m) => m.kind === 'lodestone') : allMagnets(state);
    for (const m of pool) if (inRange(ab, user, m.x, m.y)) out.push({ x: m.x, y: m.y, magnetId: m.id });
    return out;
  }
  return out;
}

function findMagnet(state, id) {
  if (state.lodestone && state.lodestone.id === id) return state.lodestone;
  return state.magnets.find((m) => m.id === id) ?? null;
}

/**
 * Use ability `abId` of `user` on `target`. `force` fixes the dice for forecasts:
 * {hit: true|false, dmg: n}; without it the battle's seeded generator rolls. Returns
 * {hit, dmg, missWhy, events, lines, counter}. Mutates the state and marks the user as acted.
 */
export function applyAbility(state, user, abId, target, force = null) {
  const ab = ABILITIES[abId];
  const result = { abId, user: user.id, target, hit: true, dmg: 0, missWhy: '', events: [], lines: [], counter: 0 };
  const victim = target.unitId ? unitById(state, target.unitId) : null;
  user.acted = true;
  user.moved = true;

  if (ab.hit && victim) {
    const hc = hitChance(state, user, ab, victim);
    result.chance = hc.chance;
    const roll = force && force.hit !== undefined ? (force.hit ? 0 : 1) : nextRandom(state);
    result.hit = roll < hc.chance / 100;
    if (!result.hit) {
      result.missWhy = missReason(hc);
      result.events.push({ type: 'miss', x: victim.x, y: victim.y, unit: victim.id, why: result.missWhy });
      result.lines.push(`${unitLabel(user)} ${ab.name} MISSES ${unitLabel(victim)} (${hc.chance}%: ${result.missWhy})`);
      return result;
    }
  }

  if (ab.dmg && victim) {
    const range = damageRange(state, user, ab, victim);
    const dmg = force && force.dmg !== undefined ? force.dmg : randomInt(state, range.min, range.max);
    result.dmg = dmg;
    const res = damageUnit(state, victim, dmg, 'blow');
    result.events.push({ type: 'hit', x: victim.x, y: victim.y, unit: victim.id, dmg: res.dealt, ko: res.ko });
    result.lines.push(`${unitLabel(user)} ${ab.name} hits ${unitLabel(victim)} -${res.dealt}${res.ko ? ' (KO)' : ''}`);
    if (!res.ko && ab.kind === 'strike' && !ab.ranged && victim.side === 'foe') {
      const counter = ENEMIES[victim.kind]?.counter ?? 0;
      if (counter > 0 && !victim.status.stunned) {
        const back = damageUnit(state, user, counter, 'counter');
        result.counter = back.dealt;
        result.events.push({ type: 'hit', x: user.x, y: user.y, unit: user.id, dmg: back.dealt, ko: back.ko, counter: true });
        result.lines.push(`${unitLabel(victim)} strikes back -${back.dealt}`);
      }
    }
  }

  if (ab.status && victim && !victim.ko) {
    addStatus(victim, ab.status.id, ab.status.rounds);
    result.events.push({ type: 'status', x: victim.x, y: victim.y, unit: victim.id, status: ab.status.id });
    if (ab.kind === 'status') result.lines.push(`${unitLabel(user)} ${ab.name}: ${unitLabel(victim)} ${ab.status.id.toUpperCase()}`);
  }

  if (ab.kind === 'shove' && victim && !victim.ko) {
    const dir = { dx: Math.sign(victim.x - user.x), dy: Math.sign(victim.y - user.y) };
    const ev = travel(state, victim, dir, 1, 'shove');
    result.events.push({ type: 'slide', event: ev });
    result.lines.push(ev.text);
  }

  if (ab.kind === 'hook' && victim && !victim.ko) {
    const dir = { dx: Math.sign(user.x - victim.x), dy: Math.sign(user.y - victim.y) };
    const tiles = manhattan(user.x, user.y, victim.x, victim.y) - 1;
    const ev = travel(state, victim, dir, tiles, 'hook');
    result.events.push({ type: 'slide', event: ev });
    result.lines.push(ev.text);
  }

  if (ab.kind === 'plant') {
    const lode = state.lodestone;
    lode.carrier = null;
    lode.x = target.x;
    lode.y = target.y;
    lode.active = true;
    result.events.push({ type: 'magnet', x: target.x, y: target.y });
    result.lines.push(`${unitLabel(user)} plants the LODESTONE`);
  }

  if (ab.kind === 'lift') {
    state.lodestone.carrier = user.id;
    state.lodestone.active = false;
    result.events.push({ type: 'magnet', x: target.x, y: target.y });
    result.lines.push(`${unitLabel(user)} lifts the LODESTONE`);
  }

  if (ab.kind === 'flip') {
    const m = findMagnet(state, target.magnetId);
    m.polarity = -m.polarity;
    result.events.push({ type: 'magnet', x: m.x, y: m.y, flip: true });
    result.lines.push(`${unitLabel(user)} flips ${m.name}: now ${m.polarity > 0 ? 'PULLS' : 'REPELS'}`);
  }

  if (ab.kind === 'switch') {
    const m = findMagnet(state, target.magnetId);
    m.active = !m.active;
    result.events.push({ type: 'magnet', x: m.x, y: m.y });
    result.lines.push(`${unitLabel(user)} switches ${m.name} ${m.active ? 'ON' : 'OFF'}`);
  }

  if (ab.kind === 'terrain' && inBounds(state, target.x, target.y)) {
    setTerrain(state, target.x, target.y, ab.terrain);
    result.events.push({ type: 'terrain', x: target.x, y: target.y, terrain: ab.terrain });
    result.lines.push(`${unitLabel(user)} ${ab.name}`);
  }

  if (ab.kind === 'heal' && victim) {
    const healed = healUnit(victim, ab.heal);
    result.events.push({ type: 'heal', x: victim.x, y: victim.y, unit: victim.id, amount: healed });
    result.lines.push(`${unitLabel(user)} ${ab.name}: ${unitLabel(victim)} +${healed}`);
  }

  return result;
}
