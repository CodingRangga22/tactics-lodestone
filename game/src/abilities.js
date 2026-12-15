// What each crew ability may target and how it changes the board when used: blows, shoves, hooks, statuses, magnets, terrain, heals.
import { ABILITIES, ABILITY_COUNT, ABILITY_IDS } from './ability-data.js';
import { DIRS, TERRAIN, inBounds, manhattan, setTerrain, tileAt } from './board-terrain.js';
import { damageRange, hitChance, missFix, missReason } from './combat-math.js';
import { ENEMIES } from './enemies.js';
import { allMagnets, isIron, magnetAt } from './magnet-field.js';
import { nextRandom, randomInt } from './random.js';
import { travel } from './slide-resolver.js';
import { wreckPylon } from './objectives.js';
import { addStatus, clearStatus } from './statuses.js';
import { damageUnit, healUnit, unitAt, unitById, unitLabel } from './units.js';

export { ABILITIES, ABILITY_COUNT, ABILITY_IDS };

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

/** Can tile (x, y) take this terrain ability? */
function tileFits(state, ab, x, y) {
  const tile = tileAt(state, x, y);
  if (unitAt(state, x, y) || magnetAt(state, x, y)) return false;
  if (ab.target === 'empty') return TERRAIN[tile.t].walk;
  if (ab.target === 'gap') return tile.t === 'pit' || tile.t === 'deep';
  if (ab.target === 'hot') return tile.t === 'forge';
  return false;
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
    // A melee blow can smash an enemy pylon standing beside the user.
    if (ab.target === 'foe' && ab.kind === 'strike' && ab.range[0] === 1 && !ab.ranged) {
      for (const m of state.magnets) if (m.wreck && manhattan(user.x, user.y, m.x, m.y) === 1) out.push({ x: m.x, y: m.y, magnetId: m.id });
    }
    return out;
  }
  if (['empty', 'gap', 'hot'].includes(ab.target)) {
    for (let y = 0; y < state.h; y += 1) {
      for (let x = 0; x < state.w; x += 1) {
        if (inRange(ab, user, x, y) && tileFits(state, ab, x, y)) out.push({ x, y });
      }
    }
    return out;
  }
  if (ab.target === 'magnet' || ab.target === 'pylon' || ab.target === 'lodestone') {
    let pool = ab.target === 'pylon' ? state.magnets : ab.target === 'lodestone' ? allMagnets(state).filter((m) => m.kind === 'lodestone') : allMagnets(state);
    if (ab.kind === 'surge' || ab.kind === 'overcharge') pool = pool.filter((m) => m.active);
    for (const m of pool) if (inRange(ab, user, m.x, m.y)) out.push({ x: m.x, y: m.y, magnetId: m.id });
  }
  return out;
}

function findMagnet(state, id) {
  if (state.lodestone && state.lodestone.id === id) return state.lodestone;
  return state.magnets.find((m) => m.id === id) ?? null;
}

const away = (from, to) => ({ dx: Math.sign(to.x - from.x), dy: Math.sign(to.y - from.y) });

/** Damage `amount` to `unit` from an ability and record it. */
function blow(state, result, unit, amount, extra = {}) {
  const res = damageUnit(state, unit, amount, 'blow');
  result.events.push({ type: 'hit', x: unit.x, y: unit.y, unit: unit.id, dmg: res.dealt, ko: res.ko, ...extra });
  return res;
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

  const pylon = target.magnetId ? findMagnet(state, target.magnetId) : null;
  if (pylon && pylon.wreck) {
    result.events.push({ type: 'terrain', x: pylon.x, y: pylon.y, terrain: 'rubble' });
    result.lines.push(`${unitLabel(user)} ${ab.name}: ${pylon.name} torn apart`);
    result.lines.push(wreckPylon(state, pylon));
    return result;
  }

  if (ab.hit && victim) {
    const hc = hitChance(state, user, ab, victim);
    result.chance = hc.chance;
    const roll = force && force.hit !== undefined ? (force.hit ? 0 : 0.999) : nextRandom(state);
    result.hit = roll < hc.chance / 100;
    if (!result.hit) {
      result.missWhy = missReason(hc, roll);
      // The structured miss behind the WHY IT MISSED card: the real roll, every modifier that
      // applied, and the fix those same rules give. Forecasts run on clones, so only a real
      // miss ever lands on the live state.
      result.miss = {
        user: unitLabel(user),
        ability: ab.name,
        victim: unitLabel(victim),
        roll: Math.min(99, Math.floor(roll * 100)),
        chance: hc.chance,
        parts: hc.parts,
        fix: missFix(state, user, ab, victim, hc),
        round: state.round,
      };
      state.lastMiss = result.miss;
      result.events.push({ type: 'miss', x: victim.x, y: victim.y, unit: victim.id, why: result.missWhy });
      result.lines.push(`MISS - ${unitLabel(user)} ${ab.name} on ${unitLabel(victim)}: ${result.missWhy}`);
      return result;
    }
  }

  if (ab.dmg && victim && (ab.dmg[1] > 0 || ab.kind === 'strike')) {
    const range = damageRange(state, user, ab, victim);
    const dmg = force && force.dmg !== undefined ? force.dmg : randomInt(state, range.min, range.max);
    result.dmg = dmg;
    if (dmg > 0) {
      const res = blow(state, result, victim, dmg);
      result.lines.push(`${unitLabel(user)} ${ab.name} hits ${unitLabel(victim)} -${res.dealt}${res.ko ? ' (KO)' : ''}`);
      const melee = ab.kind === 'strike' && !ab.ranged && !ab.reach && manhattan(user.x, user.y, victim.x, victim.y) === 1;
      if (!res.ko && melee && victim.side === 'foe') {
        const counter = ENEMIES[victim.kind]?.counter ?? 0;
        if (counter > 0 && !victim.status.stunned) {
          const back = blow(state, result, user, counter, { counter: true });
          result.counter = back.dealt;
          result.lines.push(`${unitLabel(victim)} strikes back -${back.dealt}`);
        }
      }
    }
  }

  // Splash and arc: the units beside the target.
  if ((ab.splash || ab.arc) && victim) {
    for (const d of DIRS) {
      const near = unitAt(state, victim.x + d.dx, victim.y + d.dy);
      if (!near || near === user) continue;
      if (ab.splash && near.side === 'foe') {
        const r = blow(state, result, near, ab.splash);
        result.lines.push(`${ab.name} splashes ${unitLabel(near)} -${r.dealt}${r.ko ? ' (KO)' : ''}`);
      }
      if (ab.arc && isIron(near)) {
        const r = blow(state, result, near, ab.arc);
        result.lines.push(`${ab.name} jumps to ${unitLabel(near)} -${r.dealt}${r.ko ? ' (KO)' : ''}`);
      }
    }
  }

  // Statuses on the target (or on the user and the allies around it).
  const statuses = ab.statuses ?? (ab.status ? [ab.status] : []);
  const receivers = [];
  if (ab.area && ab.kind === 'status') {
    for (const u of state.units) if (!u.ko && u.side === user.side && manhattan(u.x, u.y, user.x, user.y) <= ab.area) receivers.push(u);
  } else if (victim && !victim.ko) receivers.push(victim);
  for (const st of statuses) {
    for (const r of receivers) {
      addStatus(r, st.id, st.rounds);
      result.events.push({ type: 'status', x: r.x, y: r.y, unit: r.id, status: st.id });
    }
  }
  if (statuses.length && ab.kind === 'status') result.lines.push(`${unitLabel(user)} ${ab.name}: ${receivers.map(unitLabel).join(', ')} ${statuses.map((s) => s.id.toUpperCase()).join(' + ')}`);

  if (ab.kind === 'shove' && victim && !victim.ko) {
    const ev = travel(state, victim, away(user, victim), ab.tiles ?? 1, 'shove');
    result.events.push({ type: 'slide', event: ev });
    result.lines.push(ev.text);
  }
  if (ab.push && victim && !victim.ko) {
    const ev = travel(state, victim, away(user, victim), ab.push, 'shove');
    result.events.push({ type: 'slide', event: ev });
    result.lines.push(ev.text);
  }

  if (ab.kind === 'quake') {
    for (const d of DIRS) {
      const near = unitAt(state, user.x + d.dx, user.y + d.dy);
      if (!near) continue;
      const ev = travel(state, near, d, ab.tiles ?? 1, 'shove');
      result.events.push({ type: 'slide', event: ev });
      result.lines.push(ev.text);
    }
    if (!result.lines.length) result.lines.push(`${unitLabel(user)} ${ab.name}: nobody beside`);
  }

  if (ab.kind === 'hook' && victim && !victim.ko) {
    const tiles = manhattan(user.x, user.y, victim.x, victim.y) - 1;
    const ev = travel(state, victim, away(victim, user), tiles, 'hook');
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

  if (ab.kind === 'overcharge') {
    const m = findMagnet(state, target.magnetId);
    m.boost = 1;
    result.events.push({ type: 'magnet', x: m.x, y: m.y });
    result.lines.push(`${unitLabel(user)} overcharges ${m.name}: +1 tile this round`);
  }

  if (ab.kind === 'surge') {
    const m = findMagnet(state, target.magnetId);
    result.events.push({ type: 'magnet', x: m.x, y: m.y });
    const movers = state.units
      .filter((u) => !u.ko && isIron(u) && !u.status.anchored && !u.status.braced && manhattan(u.x, u.y, m.x, m.y) <= ab.radius && manhattan(u.x, u.y, m.x, m.y) > 1)
      .sort((a, b) => manhattan(a.x, a.y, m.x, m.y) - manhattan(b.x, b.y, m.x, m.y) || (a.id < b.id ? -1 : 1));
    for (const u of movers) {
      if (u.ko) continue;
      const dx = m.x - u.x;
      const dy = m.y - u.y;
      const dir = Math.abs(dx) >= Math.abs(dy) ? { dx: Math.sign(dx) * m.polarity, dy: 0 } : { dx: 0, dy: Math.sign(dy) * m.polarity };
      const ev = travel(state, u, dir, 1, m.polarity > 0 ? 'pull' : 'repel');
      result.events.push({ type: 'slide', event: ev });
      result.lines.push(`SURGE: ${ev.text}`);
    }
    if (!movers.length) result.lines.push(`${unitLabel(user)} surges ${m.name}: no iron within ${ab.radius}`);
  }

  if (ab.kind === 'terrain' && inBounds(state, target.x, target.y)) {
    setTerrain(state, target.x, target.y, ab.terrain);
    result.events.push({ type: 'terrain', x: target.x, y: target.y, terrain: ab.terrain });
    result.lines.push(`${unitLabel(user)} ${ab.name}`);
    if (ab.burnAround) {
      for (const d of DIRS) {
        const near = unitAt(state, target.x + d.dx, target.y + d.dy);
        if (near && near !== user) {
          addStatus(near, 'burning', ab.burnAround);
          result.events.push({ type: 'status', x: near.x, y: near.y, unit: near.id, status: 'burning' });
        }
      }
    }
  }

  if (ab.kind === 'raise') {
    const tile = tileAt(state, target.x, target.y);
    tile.h = Math.min(4, tile.h + 1);
    result.events.push({ type: 'terrain', x: target.x, y: target.y, terrain: tile.t });
    result.lines.push(`${unitLabel(user)} ${ab.name}: the tile rises to level ${tile.h}`);
  }

  if (ab.kind === 'cleanse' && victim) {
    for (const id of ['burning', 'slowed', 'stunned', 'tagged']) clearStatus(victim, id);
    const healed = healUnit(victim, ab.heal ?? 0);
    result.events.push({ type: 'heal', x: victim.x, y: victim.y, unit: victim.id, amount: healed });
    result.lines.push(`${unitLabel(user)} ${ab.name}: ${unitLabel(victim)} cleared +${healed}`);
  }

  if (ab.heal && ab.kind !== 'cleanse') {
    const pool = ab.area ? state.units.filter((u) => !u.ko && u.side === user.side && manhattan(u.x, u.y, user.x, user.y) <= ab.area) : victim ? [victim] : [];
    for (const u of pool) {
      const healed = healUnit(u, ab.heal);
      result.events.push({ type: 'heal', x: u.x, y: u.y, unit: u.id, amount: healed });
      result.lines.push(`${unitLabel(user)} ${ab.name}: ${unitLabel(u)} +${healed}`);
    }
  }

  return result;
}
