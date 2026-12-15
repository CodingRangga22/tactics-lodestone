// One battle's whole state (board, units, magnets, round, log, stats): building it from a battle plan, cloning it, logging.
import { buildTiles } from './board-terrain.js';
import { makeCartUnit, makeCrewUnit, makeFoeUnit } from './units.js';
import { mixSeed } from './random.js';

export const DIFFICULTIES = {
  apprentice: { name: 'Apprentice', foeHp: 0.8, foeDmg: -1, extraRounds: 4 },
  journeyman: { name: 'Journeyman', foeHp: 1, foeDmg: 0, extraRounds: 0 },
  master:     { name: 'Master',     foeHp: 1.25, foeDmg: 1, extraRounds: -2 },
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTIES);

/**
 * Build a battle. `plan` is a laid-out battle from battles.js (rows, heights, spawns, foes,
 * pylons, objective); `crew` is [{classId, name, bonus}] in spawn order.
 */
export function createBattle(plan, crew, seed, difficultyId = 'journeyman') {
  const diff = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.journeyman;
  const grid = buildTiles(plan.rows, plan.heights);
  const state = {
    battleId: plan.id,
    title: plan.name,
    region: plan.region,
    index: plan.index,
    of: plan.of,
    objective: { ...plan.objective, maxRounds: plan.objective.maxRounds + diff.extraRounds },
    difficulty: difficultyId,
    w: grid.w,
    h: grid.h,
    tiles: grid.tiles,
    units: [],
    magnets: plan.pylons.map((p, i) => ({
      id: `pylon${i}`,
      kind: 'pylon',
      name: p.name,
      x: p.x,
      y: p.y,
      active: p.active,
      polarity: p.polarity ?? 1,
      wreck: p.wreck ?? false,
      boost: 0,
    })),
    lodestone: null,
    round: 1,
    phase: 'crew',
    lastMiss: null,
    rng: mixSeed(seed, plan.index + 17),
    log: [],
    stats: { crewLost: 0, foesDown: 0, terrainKills: 0, pullKills: 0, biggestChain: 0, misses: 0, hits: 0 },
    outcome: null,
  };
  crew.slice(0, plan.crewSpawns.length).forEach((member, i) => {
    const spawn = plan.crewSpawns[i];
    state.units.push(makeCrewUnit(`c${i}`, member.classId, member.name, spawn.x, spawn.y, member.bonus ?? {}));
  });
  plan.foes.forEach((foe, i) => {
    state.units.push(makeFoeUnit(`f${i}`, foe.kind, foe.x, foe.y, { hp: diff.foeHp, dmg: Math.max(0, diff.foeDmg + (foe.dmg ?? 0)) }));
  });
  if (plan.cart) state.units.push(makeCartUnit(plan.cart.x, plan.cart.y));
  if (state.objective.type === 'sabotage') state.objective.targets = state.magnets.filter((m) => m.wreck).length;
  const carrier = state.units.find((u) => u.side === 'crew' && u.kind === 'foreman');
  state.lodestone = {
    id: 'lode',
    kind: 'lodestone',
    name: 'LODESTONE',
    x: carrier ? carrier.x : -1,
    y: carrier ? carrier.y : -1,
    carrier: carrier ? carrier.id : null,
    active: false,
    polarity: 1,
    lost: !carrier,
  };
  addLog(state, `${plan.name.toUpperCase()}: ${plan.objective.text}`, 'info');
  return state;
}

/** A deep-enough copy for forecasts and AI look-ahead: everything a rule can change is copied. */
export function cloneState(state) {
  return {
    ...state,
    tiles: state.tiles.map((t) => ({ ...t })),
    units: state.units.map((u) => ({ ...u, status: { ...u.status } })),
    magnets: state.magnets.map((m) => ({ ...m })),
    lodestone: state.lodestone ? { ...state.lodestone } : null,
    objective: { ...state.objective },
    stats: { ...state.stats },
    log: state.log.slice(),
    lastPull: null,
  };
}

/** Append a log line: tone is info, good, bad, miss or pull. Keeps the last 60. */
export function addLog(state, text, tone = 'info') {
  state.log.push({ round: state.round, text, tone });
  if (state.log.length > 60) state.log.shift();
}
