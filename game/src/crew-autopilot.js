// The crew autopilot: scores every move + ability + target by playing it and the pull on a copy; drives the bot and the shot scenes.
import { ABILITIES, abilityTargets, applyAbility } from './abilities.js';
import { cloneState } from './battle-state.js';
import { hitChance } from './combat-math.js';
import { manhattan } from './board-terrain.js';
import { reachableTiles } from './pathfinding.js';
import { resolvePull } from './slide-resolver.js';
import { cartOf, zoneHeld } from './objectives.js';
import { liveUnits, unitById } from './units.js';

/** How good a board is for the crew: foe hit points and lives gone, crew ones kept, the objective advanced. */
export function boardValue(state) {
  let v = 0;
  const obj = state.objective;
  for (const u of state.units) {
    if (u.side === 'foe') v += u.ko ? 14 + u.maxHp : (u.maxHp - u.hp) * (obj.type === 'forge' && u.boss ? 0.2 : 1);
    else v -= u.ko ? 30 + u.maxHp : (u.maxHp - u.hp) * 1.3;
  }
  if (obj.type === 'hold' && zoneHeld(state)) v += 10;
  if (obj.type === 'sabotage') v += (obj.wrecked ?? 0) * 40;
  const cart = cartOf(state);
  if (obj.type === 'escort' && cart) {
    v -= cart.ko ? 80 : Math.min(...obj.exit.map((e) => manhattan(cart.x, cart.y, e.x, e.y))) * 3;
  }
  return v;
}

/** Where the objective wants the crew to stand: the hold ground, a target pylon, the cart. */
function objectivePull(state, x, y) {
  const obj = state.objective;
  if (obj.type === 'hold') return Math.min(...obj.zone.map((z) => manhattan(z.x, z.y, x, y)));
  if (obj.type === 'sabotage') {
    const targets = state.magnets.filter((m) => m.wreck);
    return targets.length ? Math.min(...targets.map((m) => manhattan(m.x, m.y, x, y))) : 0;
  }
  if (obj.type === 'escort') {
    const cart = cartOf(state);
    return cart ? Math.max(0, manhattan(cart.x, cart.y, x, y) - 2) * 0.5 : 0;
  }
  return 0;
}

/** Ironbound blows that could land on a tile next round (a rough danger count). */
function danger(state, x, y) {
  let d = 0;
  for (const f of liveUnits(state, 'foe')) {
    const reach = manhattan(f.x, f.y, x, y);
    if (reach <= f.move + 1) d += 1;
  }
  return d;
}

/**
 * The best plan for one crew unit: {moveTo, abId, target, score}. `options.style` 'eager' favours
 * the pull (for the cover scene); the default plays to win.
 */
export function planCrewUnit(state, unitId, options = {}) {
  const unit = unitById(state, unitId);
  const base = boardValue(state);
  const reach = reachableTiles(state, unit);
  let best = { moveTo: { x: unit.x, y: unit.y }, abId: null, target: null, score: -Infinity };
  const foes = liveUnits(state, 'foe');
  for (const node of reach.values()) {
    const moved = cloneState(state);
    const mu = unitById(moved, unitId);
    mu.x = node.x;
    mu.y = node.y;
    mu.moved = true;
    const nearest = foes.length ? Math.min(...foes.map((f) => manhattan(f.x, f.y, node.x, node.y))) : 0;
    const wantsClose = unit.heavy || unit.kind === 'foreman' ? 1.2 : 0.4;
    const position = -objectivePull(state, node.x, node.y) * 1.5 - nearest * wantsClose - danger(moved, node.x, node.y) * (unit.hp <= 4 ? 4 : 1.2) - node.cost * 0.05;
    // Waiting here: just the pull.
    {
      const sim = cloneState(moved);
      resolvePull(sim);
      const score = boardValue(sim) - base + position - 0.5;
      if (score > best.score) best = { moveTo: { x: node.x, y: node.y }, abId: null, target: null, score };
    }
    for (const abId of mu.abilities) {
      const ab = ABILITIES[abId];
      for (const target of abilityTargets(moved, mu, abId)) {
        const victim = target.unitId ? unitById(moved, target.unitId) : null;
        if (victim && victim.side === 'crew' && ab.kind !== 'status') continue;
        const p = ab.hit && victim ? hitChance(moved, mu, ab, victim).chance / 100 : 1;
        const sim = cloneState(moved);
        const su = unitById(sim, unitId);
        const mid = ab.dmg ? Math.round((ab.dmg[0] + ab.dmg[1]) / 2) : undefined;
        applyAbility(sim, su, abId, target, { hit: true, dmg: mid });
        resolvePull(sim);
        let gain = (boardValue(sim) - base) * p;
        if (options.style === 'eager' && ['flip', 'plant', 'switch', 'hook', 'shove', 'tag'].includes(ab.kind === 'status' ? abId : ab.kind)) gain += 2;
        if (ab.kind === 'status' && abId === 'brace' && danger(moved, node.x, node.y) === 0) gain -= 3;
        const score = gain + position;
        if (score > best.score) best = { moveTo: { x: node.x, y: node.y }, abId, target, score };
      }
    }
  }
  return best;
}

/** Carry out a plan on the real state: move, then use the ability with real dice. */
export function applyCrewPlan(state, unitId, plan) {
  const unit = unitById(state, unitId);
  unit.x = plan.moveTo.x;
  unit.y = plan.moveTo.y;
  unit.moved = true;
  if (plan.abId) return applyAbility(state, unit, plan.abId, plan.target);
  unit.acted = true;
  return null;
}

/** The crew members in the order the autopilot moves them: those that can hurt a foe first. */
export function crewPlanOrder(state) {
  return liveUnits(state, 'crew').filter((u) => !u.acted).sort((a, b) => (a.id < b.id ? -1 : 1));
}
