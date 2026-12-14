// Hit chance and damage numbers, each with its itemised parts, plus the words that explain a miss.
import { manhattan, tileAt } from './board-terrain.js';
import { ENEMIES } from './enemies.js';
import { hasStatus } from './statuses.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function heightDiff(state, from, to) {
  return tileAt(state, to.x, to.y).h - tileAt(state, from.x, from.y).h;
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
  if (hasStatus(target, 'marked')) parts.push({ label: 'Marked', value: 15 });
  if (hasStatus(target, 'braced')) parts.push({ label: 'Braced', value: -10 });
  if (target.kind === 'rivet_hound' && !ab.ranged) parts.push({ label: 'Nimble hound', value: -5 });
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
  if (hasStatus(target, 'braced')) {
    bonus -= 2;
    parts.push({ label: 'Target braced', value: '-2' });
  }
  return { min: Math.max(0, ab.dmg[0] + bonus), max: Math.max(0, ab.dmg[1] + bonus), parts };
}

/** Chance (0-1) that a hit of uniform damage in [min, max] takes at least `hp`. */
export function killShare(min, max, hp) {
  if (max < hp) return 0;
  if (min >= hp) return 1;
  return (max - hp + 1) / (max - min + 1);
}

/** The words for a miss: the penalties that cost the most, else the plain odds. */
export function missReason(hit) {
  const penalties = hit.parts.filter((p) => typeof p.value === 'number' && p.value < 0).sort((a, b) => a.value - b.value);
  if (penalties.length === 0) return `${100 - hit.chance}% chance to miss`;
  return penalties.map((p) => `${p.label.toLowerCase()} ${p.value}%`).join(' · ');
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
