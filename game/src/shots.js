// The screenshot scenes behind ?shot=cover|docks|chain|title&seed=N: each plays the real rules from a fresh battle with the crew autopilot to a fixed seed.
import { ABILITIES, abilityTargets, applyAbility } from './abilities.js';
import { cloneState, createBattle } from './battle-state.js';
import { layoutBattle } from './battles.js';
import { DEFAULT_CREW } from './campaign.js';
import { applyCrewPlan, crewPlanOrder, planCrewUnit } from './crew-autopilot.js';
import { forecastPull, slideKills } from './combat-forecast.js';
import { commitAbility, createSession, endCrewTurn, isBusy, updateSession } from './battle-controller.js';
import { isLethal, resolvePull } from './slide-resolver.js';
import { checkOutcome, endRound, runFoePhase, runPullPhase } from './turn-order.js';
import { unitById } from './units.js';

const DT = 1 / 60;

function settle(session, limit = 600) {
  for (let i = 0; i < limit && isBusy(session); i += 1) updateSession(session, DT);
}

/** Play whole rounds with the autopilot (crew, pull, foes, statuses), stopping at a crew turn. */
function playRounds(state, rounds, style) {
  for (let r = 0; r < rounds && !state.outcome; r += 1) {
    for (const u of crewPlanOrder(state)) {
      if (state.outcome) break;
      applyCrewPlan(state, u.id, planCrewUnit(state, u.id, { style }));
      checkOutcome(state);
    }
    if (state.outcome) break;
    runPullPhase(state);
    if (checkOutcome(state)) break;
    runFoePhase(state);
    if (checkOutcome(state)) break;
    endRound(state);
  }
}

/** Score an action for the cover: a damaging hit whose target the pull then drags to its end. */
function coverScore(state, unit, abId, target) {
  const ab = ABILITIES[abId];
  const sim = cloneState(state);
  const res = applyAbility(sim, unitById(sim, unit.id), abId, target, { hit: true, dmg: ab.dmg ? Math.round((ab.dmg[0] + ab.dmg[1]) / 2) : undefined });
  const events = resolvePull(sim);
  const victim = target.unitId ? unitById(sim, target.unitId) : null;
  const victimEv = victim ? events.find((e) => e.unit === victim.id) : null;
  let score = slideKills(sim, events) * 5 + events.length;
  if (!ab.dmg || !victim || victim.side !== 'foe') return score - 40;
  if (victimEv && (victimEv.end === 'pit' || victimEv.end === 'sink')) score += 40 + victimEv.path.length * 2;
  else if (victimEv && isLethal(victimEv)) score += 12;
  if (victim.ko && !victimEv) score -= 30;
  if (!res.hit) score -= 50;
  return score;
}

function battleSession(index, seed) {
  const state = createBattle(layoutBattle(index, seed), DEFAULT_CREW, seed, 'journeyman');
  return createSession(state);
}

/** The best cover action for the crew members who have not moved, from where they stand. */
function bestCoverAction(state, skipId) {
  let best = null;
  for (const u of crewPlanOrder(state)) {
    if (u.moved || u.id === skipId) continue;
    for (const abId of u.abilities) {
      for (const t of abilityTargets(state, u, abId)) {
        const s = coverScore(state, u, abId, t);
        if (!best || s > best.s) best = { s, uid: u.id, abId, t };
      }
    }
  }
  return best;
}

/**
 * COVER: mid-battle, a Stonewright lines up a blow on a foe the end-of-round pull will then drag
 * into a pit. Searches a fixed range of seeds and early rounds (deterministically) for the moment.
 */
function stageCover(seed) {
  let pick = null;
  for (let s = seed; s < seed + 12; s += 1) {
    const state = battleSession(0, s).state;
    for (let round = 0; round < 3 && !state.outcome; round += 1) {
      const b = bestCoverAction(state);
      if (b && (!pick || b.s > pick.b.s)) pick = { s, round, b };
      playRounds(state, 1);
    }
  }
  const session = battleSession(0, pick ? pick.s : seed);
  const state = session.state;
  playRounds(state, pick ? pick.round : 1);
  let best = bestCoverAction(state);
  // One other crew member strikes first, for real: the big damage number on the board.
  const striker = crewPlanOrder(state).find((u) => !best || u.id !== best.uid);
  if (striker && best) {
    const before = cloneState(state);
    const plan = planCrewUnit(state, striker.id);
    if (plan.abId && plan.target.unitId !== best.t.unitId && ABILITIES[plan.abId].dmg) {
      const su = unitById(state, striker.id);
      su.x = plan.moveTo.x;
      su.y = plan.moveTo.y;
      su.moved = true;
      commitAbility(session, su, plan.abId, plan.target);
      settle(session);
      const again = bestCoverAction(state, striker.id);
      if (!again || again.s < best.s) {
        session.state = before;
        session.popups.length = 0;
        session.anims.clear();
      } else best = again;
    }
  }
  if (best) {
    session.ui.selected = best.uid;
    session.ui.ability = best.abId;
    session.ui.target = best.t;
  }
  session.time += 0.3;
  return { screen: 'battle', session };
}

/** DOCKS: the second map mid-battle, right after a shot misses (its reason in the log and on the board). */
function stageDocks(seed) {
  for (let s = seed; s < seed + 40; s += 1) {
    const session = battleSession(1, s);
    const state = session.state;
    playRounds(state, 1);
    for (const u of crewPlanOrder(state)) {
      const plan = planCrewUnit(state, u.id);
      const su = unitById(state, u.id);
      su.x = plan.moveTo.x;
      su.y = plan.moveTo.y;
      su.moved = true;
      if (!plan.abId) {
        su.acted = true;
        continue;
      }
      const res = commitAbility(session, su, plan.abId, plan.target);
      settle(session);
      if (!res.hit) {
        const next = crewPlanOrder(state)[0];
        session.ui.selected = next ? next.id : null;
        session.time = session.popups.length ? session.popups[session.popups.length - 1].born + 0.4 : session.time;
        return { screen: 'battle', session };
      }
    }
  }
  return { screen: 'battle', session: battleSession(1, seed) };
}

/** CHAIN: the end-of-round pull resolving, several Ironbound lost to the field in one turn. */
/** How good a pull is to watch: each KO counts, falls and sinks most, plus every unit that moved. */
function chainScore(fp) {
  let score = 0;
  for (const ev of fp.events) {
    if (unitById(fp.sim, ev.unit).side !== 'foe') continue;
    if (ev.end === 'pit' || ev.end === 'sink') score += 14;
    else if (isLethal(ev)) score += 9;
    if (ev.path.length) score += 1;
  }
  return score + slideKills(fp.sim, fp.events) * 4;
}

/** Plays the crew's round with the autopilot, then (unless it is the shot round) the rest of it. */
function crewRound(state) {
  for (const u of crewPlanOrder(state)) {
    applyCrewPlan(state, u.id, planCrewUnit(state, u.id, { style: 'eager' }));
    checkOutcome(state);
  }
}

function stageChain(seed) {
  // Search: which seed and round gives the biggest pull?
  let best = { score: -1, seed, round: 0 };
  for (let s = seed; s < seed + 30; s += 1) {
    const state = battleSession(0, s).state;
    for (let round = 0; round < 5 && !state.outcome; round += 1) {
      crewRound(state);
      if (state.outcome) break;
      const score = chainScore(forecastPull(state));
      if (score > best.score) best = { score, seed: s, round };
      runPullPhase(state);
      if (checkOutcome(state)) break;
      runFoePhase(state);
      if (checkOutcome(state)) break;
      endRound(state);
    }
  }
  // Replay it and stop the clock just after the CHAIN PULL callout lands.
  const session = battleSession(0, best.seed);
  const state = session.state;
  for (let round = 0; round < best.round; round += 1) {
    crewRound(state);
    runPullPhase(state);
    checkOutcome(state);
    runFoePhase(state);
    checkOutcome(state);
    endRound(state);
  }
  crewRound(state);
  const fp = forecastPull(state);
  const chain = slideKills(fp.sim, fp.events) >= 2;
  endCrewTurn(session);
  for (let i = 0; i < 900 && !session.callout; i += 1) {
    updateSession(session, DT);
    if (!chain && session.trails && session.time > session.trails.until - 2.2) break;
  }
  if (session.callout) for (let i = 0; i < 20; i += 1) updateSession(session, DT);
  return { screen: 'battle', session };
}

/** Set up the named scene; returns what main.js should draw. */
export function stageShot(name, seed) {
  if (name === 'cover') return stageCover(seed);
  if (name === 'docks') return stageDocks(seed);
  if (name === 'chain') return stageChain(seed);
  return { screen: 'title' };
}

