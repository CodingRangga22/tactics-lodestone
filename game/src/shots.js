// The screenshot scenes behind ?shot=cover|miss|chain|route|crew|title&seed=N: each plays the real rules from a fresh battle with the crew autopilot to a fixed seed.
import { ABILITIES, abilityTargets, applyAbility } from './abilities.js';
import { cloneState, createBattle } from './battle-state.js';
import { layoutBattle } from './battles.js';
import { DEFAULT_CREW, buyUpgrade, newCampaign } from './campaign.js';
import { applyCrewPlan, crewPlanOrder, planCrewUnit } from './crew-autopilot.js';
import { forecastAction, forecastPull, slideKills } from './combat-forecast.js';
import { reachableTiles } from './pathfinding.js';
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
/** Figures standing shoulder to shoulder hide each other's HP bars: count the touching pairs. */
function crowding(state) {
  const live = state.units.filter((u) => !u.ko);
  let n = 0;
  for (let i = 0; i < live.length; i += 1) {
    for (let j = i + 1; j < live.length; j += 1) {
      if (Math.abs(live[i].x - live[j].x) <= 1 && Math.abs(live[i].y - live[j].y) <= 1) n += 1;
    }
  }
  return n;
}

/** The cover search: across the first quarry battles, seeds and early rounds, the clearest strong moment. */
export function coverCandidates(seed) {
  const list = [];
  for (const index of COVER_BATTLES) {
    for (let s = seed; s < seed + 16; s += 1) {
      const state = battleSession(index, s).state;
      for (let round = 0; round < 3 && !state.outcome; round += 1) {
        const b = bestCoverAction(state);
        const foes = state.units.filter((u) => u.side === 'foe' && !u.ko).length;
        const crew = state.units.filter((u) => u.side === 'crew' && !u.ko).length;
        const crowd = crowding(state);
        if (b && crew === 5 && foes >= 4) list.push({ index, s, round, b, crowd, score: b.s - crowd * 6 + foes * 3 });
        playRounds(state, 1);
      }
    }
  }
  return list.sort((a, b) => b.score - a.score);
}

const COVER_BATTLES = [0, 1, 2];

/**
 * A real miss by another crew member before the forecast moment, searched deterministically:
 * move plus ability plus target, rolled with the battle's own dice on a clone (so a miss there
 * is the miss the live commit rolls), keeping only options that leave the forecast action, its
 * chain and its big numbers exactly as they were. The WHY IT MISSED card reads this miss.
 */
function findMissFirst(state, best) {
  const want = forecastAction(state, best.uid, best.abId, best.t);
  const options = [];
  for (const u of state.units) {
    if (u.side !== 'crew' || u.ko || u.acted || u.id === best.uid) continue;
    for (const node of reachableTiles(state, u).values()) {
      const moved = cloneState(state);
      const mu = unitById(moved, u.id);
      mu.x = node.x;
      mu.y = node.y;
      mu.moved = true;
      for (const abId of mu.abilities) {
        if (!ABILITIES[abId].hit) continue;
        for (const t of abilityTargets(moved, mu, abId)) {
          if (!t.unitId || t.unitId === best.t.unitId) continue;
          const victim = unitById(moved, t.unitId);
          if (!victim || victim.side !== 'foe') continue;
          const sim = cloneState(moved);
          const res = applyAbility(sim, unitById(sim, u.id), abId, t);
          if (res.hit || !res.miss) continue;
          const again = bestCoverAction(sim, u.id);
          if (!again || again.uid !== best.uid || again.abId !== best.abId || again.t.unitId !== best.t.unitId) continue;
          const f = forecastAction(sim, best.uid, best.abId, best.t);
          if (f.chain !== want.chain || f.big.map((b) => b.value).join() !== want.big.map((b) => b.value).join()) continue;
          options.push({ uid: u.id, moveTo: node, abId, t, parts: res.miss.parts.length, crowd: crowding(sim), cost: node.cost });
        }
      }
    }
  }
  options.sort((a, b) => a.crowd - b.crowd || b.parts - a.parts || a.cost - b.cost);
  return options[0] ?? null;
}

function stageCover(seed) {
  const pick = coverCandidates(seed)[0] ?? null;
  const index = pick ? pick.index : 0;
  const session = battleSession(index, pick ? pick.s : seed);
  const state = session.state;
  playRounds(state, pick ? pick.round : 1);
  let best = bestCoverAction(state);
  // One other crew member shoots first and misses, for real: the WHY IT MISSED card's subject,
  // with the forecast moment untouched. Only when no such miss exists does a striker hit first.
  const missFirst = best ? findMissFirst(state, best) : null;
  if (missFirst) {
    const su = unitById(state, missFirst.uid);
    su.x = missFirst.moveTo.x;
    su.y = missFirst.moveTo.y;
    su.moved = true;
    commitAbility(session, su, missFirst.abId, missFirst.t);
    settle(session);
    best = bestCoverAction(state, missFirst.uid) ?? best;
  }
  const striker = !missFirst && best ? crewPlanOrder(state).find((u) => u.id !== best.uid) : null;
  if (striker && best) {
    const before = cloneState(state);
    const plan = planCrewUnit(state, striker.id);
    if (plan.abId && plan.target.unitId !== best.t.unitId && ABILITIES[plan.abId].dmg) {
      const su = unitById(state, striker.id);
      su.x = plan.moveTo.x;
      su.y = plan.moveTo.y;
      su.moved = true;
      const res = commitAbility(session, su, plan.abId, plan.target);
      settle(session);
      const again = bestCoverAction(state, striker.id);
      if (!res.hit || !again || again.s < best.s) {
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
  // The cover carries the content strip along the very bottom, in place of the key hints, and
  // its right panel swaps the battle log for the WHY IT MISSED card.
  session.showStrip = true;
  session.cover = true;
  session.time += 0.3;
  return { screen: 'battle', session };
}

/** MISS: another region's map mid-battle, right after a shot misses (its reason in the log and on the board), terrain key open. */
function stageMiss(index, seed) {
  for (let s = seed; s < seed + 40; s += 1) {
    const session = battleSession(index, s);
    session.ui.legendOpen = true;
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
  const fallback = battleSession(index, seed);
  fallback.ui.legendOpen = true;
  return { screen: 'battle', session: fallback };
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

function stageChain(index, seed) {
  // Search: which seed and round gives the biggest pull?
  let best = { score: -1, seed, round: 0 };
  for (let s = seed; s < seed + 30; s += 1) {
    const state = battleSession(index, s).state;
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
  const session = battleSession(index, best.seed);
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

/** ROUTE: a campaign a third of the way in: battles won, scrap earned and spent at camp. */
function stageRoute(seed) {
  const campaign = newCampaign(seed, 'journeyman', ['foreman', 'hookwright', 'slinger', 'quarrier', 'coilwright']);
  for (let i = 0; i < 8; i += 1) campaign.won.push(i);
  campaign.battle = 8;
  campaign.reached = 8;
  campaign.scrap = 31;
  buyUpgrade(campaign, 1, 'unlock');
  buyUpgrade(campaign, 2, 'dmg');
  buyUpgrade(campaign, 0, 'hp');
  buyUpgrade(campaign, 3, 'unlock');
  return { screen: 'route', campaign, route: { selected: 8, focus: 0 } };
}

/** Set up the named scene; returns what main.js should draw. */
export function stageShot(name, seed) {
  if (name === 'cover') return stageCover(seed);
  if (name === 'miss') return stageMiss(12, seed);
  if (name === 'chain') return stageChain(9, seed);
  if (name === 'route') return stageRoute(seed);
  if (name === 'crew') return { screen: 'crew', crewPick: { picks: ['foreman', 'hookwright', 'slinger', 'mason', 'mender'], cursor: 7 } };
  if (name === 'howto') return { screen: 'howto' };
  if (name === 'codex') return { screen: 'codex', codex: { tab: 2, entry: 16 } };
  return { screen: 'title' };
}
