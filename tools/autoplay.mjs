// Autoplay bot: plays every battle to its end with the crew autopilot over many seeds, and fails on a stuck turn, NaN or a crash.
// Usage: node tools/autoplay.mjs [seeds=20] [difficulty=journeyman] [battleIndex|all]   (AUTOPLAY_LOG=1 prints seed 1's log)
import { createBattle } from '../game/src/battle-state.js';
import { BATTLE_COUNT, layoutBattle } from '../game/src/battles.js';
import { DEFAULT_CREW } from '../game/src/campaign.js';
import { applyCrewPlan, crewPlanOrder, planCrewUnit } from '../game/src/crew-autopilot.js';
import { checkOutcome, endRound, runFoePhase, runPullPhase } from '../game/src/turn-order.js';
import { addLog } from '../game/src/battle-state.js';

const seeds = Number(process.argv[2] ?? 20);
const difficulty = process.argv[3] ?? 'journeyman';
const only = process.argv[4] ?? 'all';

function sane(state) {
  for (const u of state.units) {
    for (const k of ['x', 'y', 'hp', 'maxHp', 'move']) {
      if (!Number.isFinite(u[k])) throw new Error(`unit ${u.id} ${k} is ${u[k]}`);
    }
    if (u.hp < 0 || u.hp > u.maxHp) throw new Error(`unit ${u.id} hp ${u.hp}/${u.maxHp}`);
    if (!u.ko && (u.x < 0 || u.y < 0 || u.x >= state.w || u.y >= state.h)) throw new Error(`unit ${u.id} off board`);
  }
  const seen = new Set();
  for (const u of state.units) {
    if (u.ko) continue;
    const k = `${u.x},${u.y}`;
    if (seen.has(k)) throw new Error(`two units on ${k}`);
    seen.add(k);
  }
}

export function playBattle(index, seed, diff) {
  const plan = layoutBattle(index, seed);
  const state = createBattle(plan, DEFAULT_CREW, seed, diff);
  let guard = 0;
  while (!state.outcome) {
    if ((guard += 1) > 60) throw new Error(`battle ${index} seed ${seed}: stuck past 60 rounds`);
    for (const unit of crewPlanOrder(state)) {
      if (state.outcome) break;
      const p = planCrewUnit(state, unit.id);
      const res = applyCrewPlan(state, unit.id, p);
      if (res) for (const line of res.lines) addLog(state, line);
      sane(state);
      checkOutcome(state);
    }
    if (state.outcome) break;
    runPullPhase(state);
    sane(state);
    if (checkOutcome(state)) break;
    runFoePhase(state);
    sane(state);
    if (checkOutcome(state)) break;
    endRound(state);
    sane(state);
  }
  return state;
}

const indexes = only === 'all' ? [...Array(BATTLE_COUNT).keys()] : [Number(only)];
let failures = 0;
const t0 = performance.now();
for (const index of indexes) {
  let wins = 0;
  let rounds = 0;
  let pullKills = 0;
  for (let s = 1; s <= seeds; s += 1) {
    try {
      const st = playBattle(index, s, difficulty);
      if (process.env.AUTOPLAY_LOG && s === 1) for (const l of st.log) console.log(`  r${l.round} ${l.text}`);
      if (st.outcome === 'won') wins += 1;
      rounds += st.round;
      pullKills += st.stats.pullKills;
    } catch (err) {
      failures += 1;
      console.error(`FAIL battle ${index} seed ${s}: ${err.stack}`);
    }
  }
  const plan = layoutBattle(index, 1);
  console.log(`battle ${String(index + 1).padStart(2)} ${plan.name.padEnd(22)} ${plan.objective.type.padEnd(8)} win ${(100 * wins / seeds).toFixed(0).padStart(3)}%  avg rounds ${(rounds / seeds).toFixed(1)}  pull KOs/battle ${(pullKills / seeds).toFixed(1)}`);
}
console.log(`${failures === 0 ? 'OK' : 'FAILED'}: ${indexes.length} battles x ${seeds} seeds (${difficulty}) in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exitCode = failures === 0 ? 0 : 1;
