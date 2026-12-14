// THE RULE: at the end of every round each active magnet pulls (or, flipped, repels) the iron nearest it in a straight line.
import { manhattan } from './board-terrain.js';
import { hasStatus } from './statuses.js';

export const RULE_SENTENCE = 'Every round, iron is pulled toward the magnet - move the magnet, and their army walks into the pit.';

/** Slide length by Manhattan distance to the magnet: close iron flies 3 tiles, far iron creeps 1. */
export const PULL_BANDS = [
  { max: 3, tiles: 3 },
  { max: 6, tiles: 2 },
  { max: 9, tiles: 1 },
];
export const FIELD_REACH = PULL_BANDS[PULL_BANDS.length - 1].max;

export function pullStrength(distance) {
  for (const band of PULL_BANDS) if (distance <= band.max) return band.tiles;
  return 0;
}

/** Iron by its make (the Ironbound, the Mason's boots) or by an Iron Tag. */
export function isIron(unit) {
  return !unit.ko && (unit.iron || hasStatus(unit, 'tagged'));
}

/** Anchored and braced units hold their ground. */
export function isAnchored(unit) {
  return hasStatus(unit, 'anchored') || hasStatus(unit, 'braced');
}

/** Every magnet that pulls this round: switched-on pylons and a Lodestone lying on the board. */
export function activeMagnets(state) {
  const list = state.magnets.filter((m) => m.active);
  const lode = state.lodestone;
  if (lode && lode.active && lode.carrier === null && !lode.lost) list.push(lode);
  return list;
}

/** Every magnet object on the board, live or not (pylons always; the Lodestone when set down). */
export function allMagnets(state) {
  const list = [...state.magnets];
  const lode = state.lodestone;
  if (lode && lode.carrier === null && !lode.lost) list.push(lode);
  return list;
}

/** The magnet object standing on (x, y), if any (a planted Lodestone blocks its tile like a pylon). */
export function magnetAt(state, x, y) {
  for (const m of allMagnets(state)) if (m.x === x && m.y === y) return m;
  return null;
}

/** The nearest active magnet to (x, y): Manhattan distance, ties to the earlier magnet. */
export function nearestMagnet(state, x, y) {
  let best = null;
  let bestDistance = Infinity;
  for (const m of activeMagnets(state)) {
    const d = manhattan(x, y, m.x, m.y);
    if (d < bestDistance) {
      best = m;
      bestDistance = d;
    }
  }
  return best ? { magnet: best, distance: bestDistance } : null;
}

/**
 * Which way and how far the field will drag `unit` this round, or null when it stays put.
 * The line runs along the longer axis to the magnet (ties go along x). A pull stops beside the
 * magnet, or once the unit is level with it; a repel runs its full length away.
 */
export function pullVector(state, unit) {
  if (!isIron(unit) || isAnchored(unit)) return null;
  const near = nearestMagnet(state, unit.x, unit.y);
  if (!near) return null;
  const { magnet, distance } = near;
  let tiles = pullStrength(distance);
  if (tiles === 0) return null;
  const dx = magnet.x - unit.x;
  const dy = magnet.y - unit.y;
  const alongX = Math.abs(dx) >= Math.abs(dy) && dx !== 0;
  const toward = alongX ? { dx: Math.sign(dx), dy: 0 } : { dx: 0, dy: Math.sign(dy) };
  const repel = magnet.polarity < 0;
  const dir = repel ? { dx: -toward.dx, dy: -toward.dy } : toward;
  if (hasStatus(unit, 'tagged')) tiles += 1;
  if (magnet.boost) tiles += magnet.boost;
  if (!repel) {
    const along = alongX ? Math.abs(dx) : Math.abs(dy);
    const across = alongX ? Math.abs(dy) : Math.abs(dx);
    tiles = Math.min(tiles, across === 0 ? along - 1 : along);
  }
  if (unit.heavy && !hasStatus(unit, 'tagged')) tiles -= 1;
  if (tiles <= 0) return null;
  return { magnet, distance, dir, tiles, repel };
}

/**
 * What the rule gauge says about the coming end of round: the magnet doing the most work, how
 * many iron units will move and the range of their slide lengths.
 */
export function describeField(state) {
  const counts = new Map();
  let movers = 0;
  let min = Infinity;
  let max = 0;
  for (const unit of state.units) {
    const pv = pullVector(state, unit);
    if (!pv) continue;
    movers += 1;
    min = Math.min(min, pv.tiles);
    max = Math.max(max, pv.tiles);
    counts.set(pv.magnet, (counts.get(pv.magnet) ?? 0) + 1);
  }
  const live = activeMagnets(state);
  let lead = live[0] ?? null;
  for (const [m, n] of counts) if (!lead || n > (counts.get(lead) ?? 0)) lead = m;
  return {
    magnets: live,
    lead,
    movers,
    min: movers ? min : 0,
    max,
    repel: lead ? lead.polarity < 0 : false,
  };
}
