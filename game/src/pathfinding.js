// Movement ranges and paths over a terraced board: terrain costs, climbing limits, friends passable, foes not.
import { DIRS, TERRAIN, inBounds, tileAt } from './board-terrain.js';
import { magnetAt } from './magnet-field.js';
import { hasStatus } from './statuses.js';
import { unitAt } from './units.js';

export const MAX_DROP = 2;

export const key = (x, y) => `${x},${y}`;

export function movePoints(unit) {
  return Math.max(0, unit.move - (hasStatus(unit, 'slowed') ? 2 : 0));
}

/** May a unit step from tile a to tile b (height and terrain only)? */
export function canStep(state, unit, ax, ay, bx, by) {
  if (!inBounds(state, bx, by)) return false;
  const a = tileAt(state, ax, ay);
  const b = tileAt(state, bx, by);
  if (magnetAt(state, bx, by)) return false;
  const ter = TERRAIN[b.t];
  // Hovering drones cross pits and water; nothing walks into a wall.
  if (unit.flying) return ter.slide !== 'block' && b.h - a.h <= unit.jump + 1;
  if (!ter.walk) return false;
  const dh = b.h - a.h;
  return dh <= unit.jump && -dh <= MAX_DROP;
}

/**
 * Every tile `unit` can end its move on, as a Map of "x,y" -> {x, y, cost, prev}. The start tile is
 * included at cost 0. Friendly units can be walked through but not stood on; foes block.
 */
export function reachableTiles(state, unit, points = movePoints(unit)) {
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  seen.set(key(unit.x, unit.y), start);
  const open = [start];
  while (open.length > 0) {
    let bi = 0;
    for (let i = 1; i < open.length; i += 1) if (open[i].cost < open[bi].cost) bi = i;
    const cur = open.splice(bi, 1)[0];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (!canStep(state, unit, cur.x, cur.y, nx, ny)) continue;
      const occupant = unitAt(state, nx, ny);
      // Friends can be walked through; the ore cart rolls through the crew too (they step aside).
      if (occupant && occupant.side !== unit.side && !(unit.cart && occupant.side === 'crew')) continue;
      const cost = cur.cost + (unit.flying ? 1 : TERRAIN[tileAt(state, nx, ny).t].cost);
      if (cost > points) continue;
      const k = key(nx, ny);
      const old = seen.get(k);
      if (old && old.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, prev: cur };
      seen.set(k, node);
      open.push(node);
    }
  }
  for (const [k, node] of seen) {
    const occupant = unitAt(state, node.x, node.y);
    if (occupant && occupant !== unit) seen.delete(k);
  }
  return seen;
}

/** The tile-by-tile path (excluding the start) to a reachable tile. */
export function pathTo(reach, x, y) {
  const path = [];
  let node = reach.get(key(x, y));
  while (node && node.prev) {
    path.unshift({ x: node.x, y: node.y });
    node = node.prev;
  }
  return path;
}

/** Steps from (x, y) to the nearest tile adjacent to (tx, ty) ignoring units (for enemy planning). */
export function walkDistanceMap(state, unit, tx, ty) {
  const dist = new Map();
  const start = key(tx, ty);
  dist.set(start, 0);
  const queue = [{ x: tx, y: ty, d: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const dir of DIRS) {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      if (!inBounds(state, nx, ny)) continue;
      const k = key(nx, ny);
      if (dist.has(k)) continue;
      if (!canStep(state, unit, nx, ny, cur.x, cur.y) && !(cur.x === tx && cur.y === ty)) continue;
      if (!TERRAIN[tileAt(state, nx, ny).t].walk) continue;
      dist.set(k, cur.d + 1);
      queue.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  return dist;
}
