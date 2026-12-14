// The Ironbound brains: each foe picks a tile and a target by its brain, and the whole turn is planned ahead as intents.
import { manhattan, tileAt, TERRAIN } from './board-terrain.js';
import { foeDamage } from './combat-math.js';
import { ENEMIES } from './enemies.js';
import { pullVector } from './magnet-field.js';
import { key, pathTo, reachableTiles, walkDistanceMap } from './pathfinding.js';
import { travel } from './slide-resolver.js';
import { cloneState } from './battle-state.js';
import { addStatus, hasStatus } from './statuses.js';
import { damageUnit, liveUnits, unitById, unitLabel } from './units.js';

/** Would the field, as it stands, drag a foe standing on (x, y) to its end? (the cautious brain's check) */
function deadlyTile(state, foe, x, y) {
  const probe = cloneState(state);
  const me = unitById(probe, foe.id);
  me.x = x;
  me.y = y;
  const pv = pullVector(probe, me);
  if (!pv) return false;
  const ev = travel(probe, me, pv.dir, pv.tiles, 'pull');
  return me.ko || ev.end === 'forge';
}

/**
 * Decide one foe's move and attack on `state` as it is. Returns
 * {foe, skip?, moveTo, path, target, attack, dmg, kills} with ids, never mutating.
 */
export function decideFoe(state, foe) {
  const def = ENEMIES[foe.kind];
  const plan = { foe: foe.id, name: unitLabel(foe), attack: def.attack.name, effect: def.attack.effect ?? null, moveTo: { x: foe.x, y: foe.y }, path: [], target: null, dmg: 0, kills: false };
  if (hasStatus(foe, 'stunned')) return { ...plan, skip: 'stunned' };
  const reach = reachableTiles(state, foe);
  const crew = liveUnits(state, 'crew');
  if (crew.length === 0) return plan;
  const cautious = def.brain === 'cautious';
  let best = null;
  for (const node of reach.values()) {
    const ter = TERRAIN[tileAt(state, node.x, node.y).t];
    if (cautious && (node.x !== foe.x || node.y !== foe.y) && deadlyTile(state, foe, node.x, node.y)) continue;
    for (const target of crew) {
      const d = manhattan(node.x, node.y, target.x, target.y);
      if (d < def.attack.range[0] || d > def.attack.range[1]) continue;
      const hit = foeDamage(state, { ...foe, x: node.x, y: node.y }, target);
      const kills = hit.dmg >= target.hp;
      let score = hit.dmg * 10 + (kills ? 60 : 0) - node.cost - (ter.standHurt ? 15 : 0);
      if (def.brain === 'hunter') score += (20 - target.hp) * 3;
      if (def.brain === 'brute') score += target.maxHp;
      const tie = node.y * 100 + node.x;
      if (!best || score > best.score || (score === best.score && tie < best.tie)) {
        best = { score, tie, node, target, dmg: hit.dmg, kills };
      }
    }
  }
  if (best) {
    return { ...plan, moveTo: { x: best.node.x, y: best.node.y }, path: pathTo(reach, best.node.x, best.node.y), target: best.target.id, targetName: unitLabel(best.target), dmg: best.dmg, kills: best.kills };
  }
  // Nobody in reach: close the distance to the nearest Stonewright.
  const maps = crew.map((c) => walkDistanceMap(state, foe, c.x, c.y));
  let move = null;
  for (const node of reach.values()) {
    if (cautious && deadlyTile(state, foe, node.x, node.y)) continue;
    let d = Infinity;
    for (const m of maps) d = Math.min(d, m.get(key(node.x, node.y)) ?? Infinity);
    if (d === Infinity) d = 50 + Math.min(...crew.map((c) => manhattan(node.x, node.y, c.x, c.y)));
    const ter = TERRAIN[tileAt(state, node.x, node.y).t];
    const score = d * 10 + node.cost + (ter.standHurt ? 30 : 0);
    const tie = node.y * 100 + node.x;
    if (!move || score < move.score || (score === move.score && tie < move.tie)) move = { score, tie, node };
  }
  if (move) return { ...plan, moveTo: { x: move.node.x, y: move.node.y }, path: pathTo(reach, move.node.x, move.node.y) };
  return plan;
}

/** Carry out a decided plan: walk, then strike. Returns {events, lines}. Mutates the state. */
export function applyFoePlan(state, plan) {
  const foe = unitById(state, plan.foe);
  const out = { events: [], lines: [] };
  if (!foe || foe.ko) return out;
  foe.acted = true;
  if (plan.skip) {
    out.lines.push(`${unitLabel(foe)} is stunned and loses its turn`);
    out.events.push({ type: 'skip', unit: foe.id, x: foe.x, y: foe.y });
    return out;
  }
  if (plan.path.length) {
    out.events.push({ type: 'walk', unit: foe.id, from: { x: foe.x, y: foe.y }, path: plan.path });
    foe.x = plan.moveTo.x;
    foe.y = plan.moveTo.y;
    const ter = TERRAIN[tileAt(state, foe.x, foe.y).t];
    if (ter.standHurt) damageUnit(state, foe, ter.standHurt, 'spikes');
  }
  const target = plan.target ? unitById(state, plan.target) : null;
  if (target && !target.ko && !foe.ko) {
    const hit = foeDamage(state, foe, target);
    const res = damageUnit(state, target, hit.dmg, 'blow');
    out.events.push({ type: 'hit', x: target.x, y: target.y, unit: target.id, dmg: res.dealt, ko: res.ko, by: foe.id });
    out.lines.push(`${unitLabel(foe)} ${ENEMIES[foe.kind].attack.name} -> ${unitLabel(target)} -${res.dealt}${res.ko ? ' (KO)' : ''}`);
    const effect = ENEMIES[foe.kind].attack.effect;
    if (effect && !target.ko) applyEffect(state, foe, target, effect, out);
  }
  return out;
}

// Riders last into the crew's next turn (statuses tick down at the end of every round).
const EFFECT_ROUNDS = { burning: 2, marked: 2, slowed: 2, stunned: 2 };

/** A foe attack's rider: a status on the victim, or a chain drag one tile toward the attacker. */
function applyEffect(state, foe, target, effect, out) {
  if (effect === 'drag') {
    if (manhattan(foe.x, foe.y, target.x, target.y) <= 1) return;
    const dx = foe.x - target.x;
    const dy = foe.y - target.y;
    const dir = Math.abs(dx) >= Math.abs(dy) ? { dx: Math.sign(dx), dy: 0 } : { dx: 0, dy: Math.sign(dy) };
    const ev = travel(state, target, dir, 1, 'drag');
    out.events.push({ type: 'slide', event: ev });
    out.lines.push(ev.text);
    return;
  }
  addStatus(target, effect, EFFECT_ROUNDS[effect] ?? 1);
  out.events.push({ type: 'status', x: target.x, y: target.y, unit: target.id, status: effect });
  out.lines.push(`${unitLabel(target)} is ${effect.toUpperCase()}`);
}

/** The foes in the order they act: bosses last, then by id. */
export function foeOrder(state) {
  return liveUnits(state, 'foe').sort((a, b) => (a.boss === b.boss ? (a.id < b.id ? -1 : 1) : a.boss ? 1 : -1));
}

/**
 * ENEMY INTENTS: play the whole Ironbound turn on a copy of `state` and list what each foe will do.
 * Because their blows always land and their brains are deterministic, the list is exact.
 */
export function planIntents(state) {
  const sim = cloneState(state);
  const intents = [];
  for (const foe of foeOrder(sim)) {
    if (foe.ko) continue;
    const plan = decideFoe(sim, foe);
    intents.push(plan);
    applyFoePlan(sim, plan);
  }
  return { intents, after: sim };
}
