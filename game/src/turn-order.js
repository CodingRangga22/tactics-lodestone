// The round: CREW acts -> THE PULL (end of round for iron) -> IRONBOUND act -> statuses tick; plus win/loss checks and the turn-order bar.
import { addLog } from './battle-state.js';
import { applyFoePlan, decideFoe, foeOrder } from './enemy-ai.js';
import { isLethal, resolvePull } from './slide-resolver.js';
import { expireStatuses, hasStatus } from './statuses.js';
import { damageUnit, liveUnits, unitById, unitLabel } from './units.js';

/** Crew members that have not acted yet this round. */
export function crewToAct(state) {
  return liveUnits(state, 'crew').filter((u) => !u.acted);
}

/** The end of the crew's turn: the magnet field pulls. Returns the slide events. */
export function runPullPhase(state) {
  state.phase = 'pull';
  const events = resolvePull(state);
  let kills = 0;
  for (const ev of events) {
    const unit = unitById(state, ev.unit);
    addLog(state, ev.text, isLethal(ev) ? 'pull' : 'info');
    if (isLethal(ev) && unit.side === 'foe') kills += 1;
    for (const h of ev.hurts) {
      const other = unitById(state, h.id);
      if (h.id !== ev.unit && h.ko && other.side === 'foe') kills += 1;
    }
  }
  state.stats.pullKills += kills;
  state.stats.biggestChain = Math.max(state.stats.biggestChain, kills);
  state.lastPull = { events, kills, round: state.round };
  if (kills >= 2) addLog(state, `CHAIN PULL: ${kills} Ironbound lost to the field`, 'good');
  state.phase = 'foe';
  return events;
}

/** One foe's whole action, decided on the board as it is now. */
export function runFoeAction(state, foe) {
  const plan = decideFoe(state, foe);
  const out = applyFoePlan(state, plan);
  for (const line of out.lines) addLog(state, line, plan.skip ? 'info' : 'bad');
  return { plan, ...out };
}

/** Every foe acts in order (used by the autoplay bot and fast-forward). */
export function runFoePhase(state) {
  const all = [];
  for (const foe of foeOrder(state)) {
    if (foe.ko || checkOutcome(state)) continue;
    all.push(runFoeAction(state, foe));
  }
  return all;
}

/** Statuses tick at the end of the round: burns hurt, then every status counts down. */
export function endRound(state) {
  const events = [];
  for (const unit of state.units) {
    if (unit.ko) continue;
    if (hasStatus(unit, 'burning')) {
      const res = damageUnit(state, unit, 2, 'burn');
      events.push({ type: 'hit', x: unit.x, y: unit.y, unit: unit.id, dmg: res.dealt, ko: res.ko, burn: true });
      addLog(state, `${unitLabel(unit)} burns -${res.dealt}${res.ko ? ' (KO)' : ''}`, 'bad');
    }
    expireStatuses(unit);
  }
  const outcome = checkOutcome(state, true);
  if (!outcome) {
    state.round += 1;
    state.phase = 'crew';
    for (const unit of state.units) {
      unit.acted = false;
      unit.moved = false;
    }
    addLog(state, `ROUND ${state.round}`, 'info');
  }
  return events;
}

/**
 * Won, lost or still on. rout: every foe down. survive: last until the round limit. forge: the
 * named boss down. Any objective is lost when the crew is gone or (for rout) the rounds run out.
 */
export function checkOutcome(state, roundEnding = false) {
  if (state.outcome) return state.outcome;
  const obj = state.objective;
  const crew = liveUnits(state, 'crew');
  const foes = liveUnits(state, 'foe');
  let outcome = null;
  if (crew.length === 0) outcome = 'lost';
  else if (obj.type === 'rout' && foes.length === 0) outcome = 'won';
  else if (obj.type === 'boss' && !foes.some((f) => f.boss)) outcome = 'won';
  else if (obj.type === 'survive' && roundEnding && state.round >= obj.maxRounds) outcome = 'won';
  else if (obj.type === 'survive' && foes.length === 0) outcome = 'won';
  else if (roundEnding && state.round >= obj.maxRounds) outcome = 'lost';
  if (outcome) {
    state.outcome = outcome;
    state.phase = outcome;
    addLog(state, outcome === 'won' ? 'VICTORY: the quarry is held' : 'DEFEAT: the Ironbound hold the quarry', outcome === 'won' ? 'good' : 'bad');
  }
  return outcome;
}

/** The turn-order bar: this round's crew (acted or not), the pull, then the Ironbound in acting order. */
export function turnOrderEntries(state) {
  const entries = [];
  for (const unit of liveUnits(state, 'crew')) entries.push({ kind: 'crew', unit, done: unit.acted });
  entries.push({ kind: 'pull' });
  for (const unit of foeOrder(state)) entries.push({ kind: 'foe', unit, done: state.phase === 'foe' && unit.acted });
  return entries;
}
