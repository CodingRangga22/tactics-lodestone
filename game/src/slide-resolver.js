// Resolves every forced move (the end-of-round pull, shoves, hooks): tile by tile through ledges, crashes, pits, water, spikes and forge.
import { TERRAIN, inBounds, tileAt } from './board-terrain.js';
import { pullVector, magnetAt } from './magnet-field.js';
import { addStatus } from './statuses.js';
import { damageUnit, knockOut, unitAt, unitLabel } from './units.js';

export const CRASH_DAMAGE = 2;
export const LEDGE_DAMAGE = 1;
export const BOSS_BRINK_DAMAGE = 3;

/**
 * Move `unit` up to `tiles` steps in `dir`, applying what each tile does. Returns an event:
 * {unit, cause, from, path, end, other, hurts:[{id, dmg, why}], text}. `end` is one of free, rim,
 * ledge, crash, wall, pit, sink, forge, sand, ko. Mutates the state.
 */
export function travel(state, unit, dir, tiles, cause) {
  const event = { unit: unit.id, cause, from: { x: unit.x, y: unit.y }, path: [], end: 'free', other: null, hurts: [], dir };
  const hurt = (target, dmg, why) => {
    const res = damageUnit(state, target, dmg, why);
    event.hurts.push({ id: target.id, dmg: res.dealt, why, ko: res.ko });
    return res.ko;
  };
  for (let step = 0; step < tiles; step += 1) {
    const nx = unit.x + dir.dx;
    const ny = unit.y + dir.dy;
    if (!inBounds(state, nx, ny)) {
      event.end = 'rim';
      break;
    }
    const here = tileAt(state, unit.x, unit.y);
    const next = tileAt(state, nx, ny);
    const ter = TERRAIN[next.t];
    if (next.h > here.h) {
      event.end = 'ledge';
      hurt(unit, LEDGE_DAMAGE, 'ledge');
      break;
    }
    const other = unitAt(state, nx, ny);
    if (other) {
      event.end = 'crash';
      event.other = other.id;
      hurt(unit, CRASH_DAMAGE, 'crash');
      hurt(other, CRASH_DAMAGE, 'crash');
      if (!unit.ko) addStatus(unit, 'stunned', 1);
      if (!other.ko) addStatus(other, 'stunned', 1);
      break;
    }
    if (ter.slide === 'block' || magnetAt(state, nx, ny)) {
      event.end = 'wall';
      hurt(unit, CRASH_DAMAGE, 'wall');
      if (!unit.ko) addStatus(unit, 'stunned', 1);
      break;
    }
    const hole = ter.slide === 'fall' || ter.slide === 'sink';
    if (unit.boss && hole) {
      // Bosses are too broad to go over the edge: they teeter on the brink and take a knock.
      event.end = 'brink';
      hurt(unit, BOSS_BRINK_DAMAGE, 'brink');
      break;
    }
    unit.x = nx;
    unit.y = ny;
    event.path.push({ x: nx, y: ny });
    const drop = here.h - next.h;
    if (drop >= 2 && !unit.flying && ter.slide !== 'fall' && ter.slide !== 'sink') {
      if (hurt(unit, 2 * (drop - 1), 'drop')) {
        event.end = 'ko';
        break;
      }
    }
    if (unit.flying && (hole || ter.slide === 'burn')) {
      // A hovering drone sails over pits, water and slag.
      continue;
    }
    if (ter.slide === 'fall') {
      knockOut(state, unit, 'fell');
      event.end = 'pit';
      break;
    }
    if (ter.slide === 'sink') {
      knockOut(state, unit, 'sank');
      event.end = 'sink';
      break;
    }
    if (ter.slide === 'burn') {
      event.end = 'forge';
      if (unit.boss) {
        // The forge is the one thing that can unmake a boss: it melts.
        event.hurts.push({ id: unit.id, dmg: unit.hp, why: 'forge', ko: true });
        knockOut(state, unit, 'forge');
      } else if (!hurt(unit, ter.hurt, 'forge')) addStatus(unit, 'burning', 2);
      else unit.koWhy = 'forge';
      break;
    }
    if (ter.hurt && hurt(unit, ter.hurt, next.t)) {
      event.end = 'ko';
      break;
    }
    if (ter.douse) delete unit.status.burning;
    if (ter.slide === 'stop') {
      event.end = 'sand';
      break;
    }
  }
  event.ko = unit.ko;
  event.text = describeTravel(state, unit, event);
  return event;
}

const END_WORDS = {
  free: '',
  rim: 'stops at the rim',
  ledge: 'hits a ledge -1',
  crash: 'CRASH',
  wall: 'crashes into a wall -2',
  pit: 'INTO THE PIT',
  sink: 'SINKS',
  forge: 'INTO THE FORGE -4',
  sand: 'stopped by sand',
  ko: 'is knocked out',
  brink: 'teeters on the brink -3',
};

/** "RIVET HOUND pulled 2 INTO THE PIT" and the like, for the log and the chain line. */
export function describeTravel(state, unit, event) {
  const verb = { pull: 'pulled', repel: 'repelled', hook: 'hooked', drag: 'dragged' }[event.cause] ?? 'shoved';
  let tail = END_WORDS[event.end] ?? '';
  if (event.end === 'crash') {
    const other = state.units.find((u) => u.id === event.other);
    tail = `crashes into ${other ? unitLabel(other) : 'a unit'} (-2 each, stunned)`;
  }
  if (event.ko && !['pit', 'sink', 'ko'].includes(event.end)) tail += ' (KO)';
  if (event.end === 'ko') tail = 'is knocked out';
  const n = event.path.length;
  return `${unitLabel(unit)} ${verb}${n ? ' ' + n : ''}${tail ? ' ' + tail : ''}`.trim();
}

/** The iron that will move this round, nearest its magnet first (ties by id), with each pull vector. */
export function pullOrder(state) {
  const movers = [];
  for (const unit of state.units) {
    const pv = pullVector(state, unit);
    if (pv) movers.push({ unit, pv });
  }
  movers.sort((a, b) => a.pv.distance - b.pv.distance || (a.unit.id < b.unit.id ? -1 : 1));
  return movers;
}

/**
 * THE END-OF-ROUND PULL. Every iron unit that is not anchored slides toward (or away from) its
 * nearest active magnet, nearest first, each slide re-reading the board the earlier ones left.
 * Returns the slide events in order. Mutates the state; forecasts call it on a clone.
 */
export function resolvePull(state) {
  const events = [];
  for (const { unit } of pullOrder(state)) {
    if (unit.ko) continue;
    const pv = pullVector(state, unit);
    if (!pv) continue;
    const event = travel(state, unit, pv.dir, pv.tiles, pv.repel ? 'repel' : 'pull');
    event.magnet = pv.magnet.id;
    events.push(event);
  }
  return events;
}

/** True when a slide event cost the unit its place on the board. */
export function isLethal(event) {
  return event.ko || event.end === 'pit' || event.end === 'sink' || event.end === 'ko';
}
