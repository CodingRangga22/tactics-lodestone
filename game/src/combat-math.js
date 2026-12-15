// Hit chance and damage numbers, each with its itemised parts, plus the words that explain a miss.
import { ABILITIES } from './ability-data.js';
import { manhattan, tileAt } from './board-terrain.js';
import { ENEMIES } from './enemies.js';
import { hasStatus } from './statuses.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function heightDiff(state, from, to) {
  return tileAt(state, to.x, to.y).h - tileAt(state, from.x, from.y).h;
}

/**
 * Cover for a ranged shot: a rubble block or crate on the tile beside the target, on the shooter's
 * side (the step from the target toward the shooter along the longer axis). Returns its name or ''.
 */
export function coverBetween(state, user, target) {
  const dx = user.x - target.x;
  const dy = user.y - target.y;
  if (Math.abs(dx) + Math.abs(dy) < 2) return '';
  const step = Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
  const t = tileAt(state, target.x + step.x, target.y + step.y);
  if (!t) return '';
  return { '#': 'Rubble', c: 'Crate' }[t.t] ?? '';
}

/** Chance in percent that `user`'s ability `ab` lands on `target`, with the parts that make it. */
export function hitChance(state, user, ab, target) {
  if (!ab.hit) return { chance: 100, parts: [{ label: 'Sure', value: 100 }] };
  const parts = [{ label: ab.ranged ? 'Ranged base' : 'Melee base', value: ab.hit }];
  const d = manhattan(user.x, user.y, target.x, target.y);
  if (ab.ranged && d > 3) parts.push({ label: `Range ${d}`, value: -5 * (d - 3) });
  const dh = heightDiff(state, user, target);
  if (dh > 0) parts.push({ label: 'Uphill', value: -10 * dh });
  if (dh < 0 && ab.ranged) parts.push({ label: 'High ground', value: 5 });
  if (ab.ranged) {
    const cover = coverBetween(state, user, target);
    if (cover) parts.push({ label: `${cover} cover`, value: -10 });
  }
  if (hasStatus(target, 'marked')) parts.push({ label: 'Marked', value: 15 });
  if (hasStatus(target, 'braced')) parts.push({ label: 'Target braced', value: -10 });
  const nimble = ENEMIES[target.kind]?.nimble;
  if (nimble && !ab.ranged) parts.push({ label: `Nimble ${ENEMIES[target.kind].name.split(' ').pop().toLowerCase()}`, value: -nimble });
  if (ENEMIES[target.kind]?.flying && !ab.ranged) parts.push({ label: 'Hovering', value: -10 });
  const chance = clamp(parts.reduce((sum, p) => sum + p.value, 0), 10, 100);
  return { chance, parts };
}

/** Damage range [min, max] of `ab` from `user` on `target`, with its parts. */
export function damageRange(state, user, ab, target) {
  if (!ab.dmg) return { min: 0, max: 0, parts: [] };
  const parts = [{ label: ab.name, value: `${ab.dmg[0]}-${ab.dmg[1]}` }];
  let bonus = 0;
  if (user.dmgBonus) {
    bonus += user.dmgBonus;
    parts.push({ label: 'Camp upgrade', value: `+${user.dmgBonus}` });
  }
  if (hasStatus(user, 'rallied')) {
    bonus += 1;
    parts.push({ label: 'Rallied', value: '+1' });
  }
  if (heightDiff(state, user, target) < 0) {
    bonus += 1;
    parts.push({ label: 'High ground', value: '+1' });
  }
  if (ab.ironBonus && (target.iron || hasStatus(target, 'tagged'))) {
    bonus += ab.ironBonus;
    parts.push({ label: 'Spark on iron', value: `+${ab.ironBonus}` });
  }
  if (hasStatus(target, 'braced')) {
    bonus -= 2;
    parts.push({ label: 'Target braced', value: '-2' });
  }
  const armor = ENEMIES[target.kind]?.armor ?? 0;
  if (armor && target.side === 'foe') {
    bonus -= armor;
    parts.push({ label: 'Armour plate', value: `-${armor}` });
  }
  return { min: Math.max(0, ab.dmg[0] + bonus), max: Math.max(0, ab.dmg[1] + bonus), parts };
}

/** Chance (0-1) that a hit of uniform damage in [min, max] takes at least `hp`. */
export function killShare(min, max, hp) {
  if (max < hp) return 0;
  if (min >= hp) return 1;
  return (max - hp + 1) / (max - min + 1);
}

/**
 * The words for a miss: every modifier that cut the odds, largest first, and the roll against the
 * final chance ("rubble cover -10%, target braced -10% · rolled 81 vs 65%"). `roll` is 0-1.
 */
export function missReason(hit, roll) {
  const penalties = hit.parts.slice(1).filter((p) => typeof p.value === 'number' && p.value < 0).sort((a, b) => a.value - b.value);
  const rolled = `rolled ${Math.min(99, Math.floor(roll * 100))} vs ${hit.chance}%`;
  if (penalties.length === 0) return `no penalty · ${rolled}`;
  return `${penalties.map((p) => `${p.label.toLowerCase()} ${p.value}%`).join(', ')} · ${rolled}`;
}

/**
 * The best fix for a miss, computed from the same modifiers that caused it: each candidate removes
 * one penalty (or adds the mark bonus), and the resulting chance is the old chance plus that gain,
 * clamped the way hitChance clamps. Returns {label, gain, chance}.
 */
export function missFix(state, user, ab, target, hit) {
  const candidates = [];
  for (const part of hit.parts.slice(1)) {
    if (typeof part.value !== 'number' || part.value >= 0) continue;
    if (part.label.startsWith('Range')) candidates.push({ label: 'STEP TO RANGE 3', gain: -part.value, rank: 2 });
    else if (part.label.endsWith('cover')) candidates.push({ label: `SHOOT PAST THE ${part.label.split(' ')[0].toUpperCase()}`, gain: -part.value, rank: 3 });
    else if (part.label === 'Uphill') candidates.push({ label: 'TAKE HIGH GROUND', gain: -part.value + (ab.ranged ? 5 : 0), rank: 4 });
    else if (part.label === 'Target braced') candidates.push({ label: 'WAIT OUT THE BRACE', gain: -part.value, rank: 1 });
  }
  const canMark = state.units.some(
    (u) => u.side === user.side && !u.ko && u.abilities.some((id) => ABILITIES[id].status?.id === 'marked'),
  );
  if (canMark && !hasStatus(target, 'marked')) candidates.push({ label: 'MARK IT FIRST', gain: 15, rank: 0 });
  candidates.sort((a, b) => b.gain - a.gain || b.rank - a.rank);
  const best = candidates[0] ?? { label: 'NO PENALTY TO REMOVE', gain: 0 };
  return { label: best.label, gain: best.gain, chance: clamp(hit.chance + best.gain, 10, 100) };
}

/** The exact damage an Ironbound attack deals (their blows always land), with its parts. */
export function foeDamage(state, foe, target) {
  const def = ENEMIES[foe.kind];
  let dmg = def.attack.dmg + (foe.dmgBonus ?? 0);
  const parts = [`${def.attack.name} ${def.attack.dmg}`];
  if (foe.dmgBonus) parts.push(`+${foe.dmgBonus} difficulty`);
  if (heightDiff(state, foe, target) < 0) {
    dmg += 1;
    parts.push('+1 high ground');
  }
  if (hasStatus(target, 'braced')) {
    dmg -= 2;
    parts.push('-2 braced');
  }
  return { dmg: Math.max(0, dmg), parts };
}
