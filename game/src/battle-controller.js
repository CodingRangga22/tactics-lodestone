// Runs a battle for the player: selection, move, ability targeting and confirm, undo, end turn, and the animated pull / enemy turn sequence.
import { ABILITIES, abilityBlocker, abilityTargets, applyAbility } from './abilities.js';
import { addLog } from './battle-state.js';
import { sfx } from './audio.js';
import { foeOrder } from './enemy-ai.js';
import { key, pathTo, reachableTiles } from './pathfinding.js';
import { checkOutcome, crewToAct, endRound, runFoeAction, runPullPhase } from './turn-order.js';
import { liveUnits, unitAt, unitById, unitLabel } from './units.js';

export const STEP_TILE = 0.11;

let sessionCount = 0;

export function createSession(state) {
  sessionCount += 1;
  return {
    id: sessionCount,
    state,
    version: 0,
    time: 0,
    ui: { selected: null, ability: null, target: null, hover: null, cursor: null, confirmEnd: false, undo: null, inspect: null },
    anims: new Map(),
    fades: [],
    popups: [],
    steps: [],
    wait: 0,
    banner: null,
    callout: null,
    over: null,
  };
}

export function isBusy(session) {
  return session.steps.length > 0 || session.wait > 0;
}

function touch(session) {
  session.version += 1;
}

function popup(session, tx, ty, text, color, extra = {}) {
  session.popups.push({ tx, ty, text, color, born: session.time + (extra.delay ?? 0), life: extra.life ?? 1.3, size: extra.size, sub: extra.sub });
  if (session.popups.length > 40) session.popups.shift();
}

/** Animate a unit along tiles from `from` through `path`, starting after `delay` seconds. */
function animate(session, unitId, from, path, delay, perTile, end) {
  const pts = [from, ...path];
  session.anims.set(unitId, { pts, start: session.time + delay, perTile, end: end ?? null });
  return delay + Math.max(0, pts.length - 1) * perTile;
}

/** Where a unit is drawn right now (fractional tile coords) and how far it has sunk (falls). */
export function displayPos(session, unit) {
  const a = session.anims.get(unit.id);
  if (!a) return { x: unit.x, y: unit.y, sink: 0, alpha: 1, moving: false };
  const t = session.time - a.start;
  const n = a.pts.length - 1;
  if (t <= 0) return { x: a.pts[0].x, y: a.pts[0].y, sink: 0, alpha: 1, moving: false };
  const k = n > 0 ? t / a.perTile : 0;
  if (k >= n) {
    const last = a.pts[n];
    const after = t - n * a.perTile;
    const falling = a.end === 'pit' || a.end === 'sink';
    const gone = unit.ko ? Math.min(1, after / 0.5) : 0;
    return { x: last.x, y: last.y, sink: falling ? gone : 0, alpha: unit.ko ? 1 - gone : 1, moving: false, done: after > 0.6 };
  }
  const i = Math.floor(k);
  const f = k - i;
  return { x: a.pts[i].x + (a.pts[i + 1].x - a.pts[i].x) * f, y: a.pts[i].y + (a.pts[i + 1].y - a.pts[i].y) * f, sink: 0, alpha: 1, moving: true };
}

/** Is a knocked-out unit still on screen (finishing its slide or fade)? */
export function stillShown(session, unit) {
  if (!unit.ko) return true;
  const a = session.anims.get(unit.id);
  if (a) return !displayPos(session, unit).done;
  const fade = session.fades.find((f) => f.id === unit.id);
  return fade ? session.time - fade.start < 0.6 : false;
}

export function fadeAlpha(session, unit) {
  const fade = session.fades.find((f) => f.id === unit.id);
  if (!fade) return 1;
  return Math.max(0, 1 - (session.time - fade.start) / 0.6);
}

function queue(session, hold, run) {
  session.steps.push({ hold, run });
}

/** Advance time; run the next queued step when the current one has had its time. */
export function updateSession(session, dt) {
  session.time += dt;
  session.wait -= dt;
  while (session.wait <= 0 && session.steps.length > 0) {
    const step = session.steps.shift();
    const extra = step.run ? step.run() : 0;
    session.wait = (step.hold ?? 0) + (typeof extra === 'number' ? extra : 0);
    touch(session);
  }
  if (session.wait < 0) session.wait = 0;
  session.popups = session.popups.filter((p) => session.time - p.born < p.life + 0.1);
}

// ------------------------------------------------------------------ playing out events

const END_POP = { pit: 'INTO THE PIT!', sink: 'SANK!', forge: 'INTO THE FORGE!', crash: 'CRASH!', wall: 'CRASH!', ledge: 'LEDGE!', sand: 'SAND', brink: 'BRINK!' };

/** Show one slide: animate it and pop its consequence. Returns its duration. */
function showSlide(session, ev, delay) {
  const dur = animate(session, ev.unit, ev.from, ev.path, delay, STEP_TILE, ev.end);
  const last = ev.path.length ? ev.path[ev.path.length - 1] : ev.from;
  const label = END_POP[ev.end];
  if (label) popup(session, last.x, last.y, label, ev.end === 'crash' || ev.end === 'wall' ? '#ffd166' : '#ff5a3a', { delay: dur, size: 20, life: 2.6 });
  for (const h of ev.hurts) {
    const u = unitById(session.state, h.id);
    if (h.dmg > 0) popup(session, u.x, u.y, `-${h.dmg}`, u.side === 'crew' ? '#ff6a5a' : '#ffe08a', { delay: dur + 0.15, size: 24 });
  }
  return dur;
}

/** Popups and animations for an ability's result events. */
function showResult(session, result) {
  let dur = 0;
  for (const ev of result.events) {
    if (ev.type === 'hit') {
      const u = unitById(session.state, ev.unit);
      popup(session, ev.x, ev.y, `-${ev.dmg}`, u.side === 'crew' ? '#ff6a5a' : '#ffe08a', { size: ev.counter ? 22 : 30, sub: ev.counter ? 'COUNTER' : ev.ko ? 'KO' : undefined });
      if (ev.ko) session.fades.push({ id: ev.unit, start: session.time + 0.3 });
      sfx('hit');
    } else if (ev.type === 'miss') {
      popup(session, ev.x, ev.y, 'MISS', '#ffd166', { size: 26, sub: ev.why, life: 2.2 });
      sfx('miss');
    } else if (ev.type === 'status') {
      popup(session, ev.x, ev.y, ev.status.toUpperCase(), '#7fdcff', { size: 16, delay: 0.25 });
    } else if (ev.type === 'slide') {
      dur = Math.max(dur, showSlide(session, ev.event, 0.15));
      sfx('slide');
    } else if (ev.type === 'magnet') {
      sfx('magnet');
    } else if (ev.type === 'terrain') {
      sfx('crash');
    }
  }
  return dur;
}

// ------------------------------------------------------------------ player commands

function selectedUnit(session) {
  return session.ui.selected ? unitById(session.state, session.ui.selected) : null;
}

function canCommand(session) {
  return !isBusy(session) && session.state.phase === 'crew' && !session.state.outcome;
}

export function selectUnit(session, unitId) {
  const u = unitById(session.state, unitId);
  if (!u || u.ko) return;
  if (u.side !== 'crew') {
    session.ui.inspect = u.id;
    touch(session);
    return;
  }
  session.ui.selected = u.id;
  session.ui.inspect = null;
  session.ui.ability = null;
  session.ui.target = null;
  session.ui.confirmEnd = false;
  if (!u.acted) {
    // Default to the first usable ability's range so attack reach is always on show.
    session.ui.ability = null;
  }
  sfx('select');
  touch(session);
}

export function chooseAbility(session, index) {
  if (!canCommand(session)) return;
  const u = selectedUnit(session);
  if (!u || u.acted) return;
  const abId = typeof index === 'number' ? u.abilities[index] : index;
  if (!abId || abilityBlocker(session.state, u, abId)) return;
  session.ui.ability = session.ui.ability === abId ? null : abId;
  session.ui.target = null;
  session.ui.confirmEnd = false;
  const targets = session.ui.ability ? abilityTargets(session.state, u, abId) : [];
  if (targets.length === 1 && ABILITIES[abId].target === 'self') session.ui.target = targets[0];
  sfx('click');
  touch(session);
}

function sameTarget(a, b) {
  return a && b && a.x === b.x && a.y === b.y;
}

/** Pick or confirm a target tile: first click shows the forecast, the same click again commits. */
function targetTile(session, x, y) {
  const u = selectedUnit(session);
  const targets = abilityTargets(session.state, u, session.ui.ability);
  const t = targets.find((tt) => tt.x === x && tt.y === y);
  if (!t) return false;
  if (sameTarget(session.ui.target, t)) confirmAbility(session);
  else {
    session.ui.target = t;
    sfx('click');
    touch(session);
  }
  return true;
}

export function confirmAbility(session) {
  if (!canCommand(session)) return;
  const u = selectedUnit(session);
  const t = session.ui.target;
  if (!u || !t || !session.ui.ability) return;
  commitAbility(session, u, session.ui.ability, t);
}

/** Use an ability for real (player confirm, or a staged shot): dice, log, popups, then the outcome check. */
export function commitAbility(session, u, abId, t) {
  const result = applyAbility(session.state, u, abId, t);
  for (const line of result.lines) addLog(session.state, line, result.hit ? (line.includes('MISS') ? 'miss' : 'good') : 'miss');
  if (!result.hit) session.state.stats.misses += 1;
  else session.state.stats.hits += 1;
  session.ui.undo = null;
  session.ui.ability = null;
  session.ui.target = null;
  const dur = showResult(session, result);
  session.wait = Math.max(session.wait, dur + 0.25);
  touch(session);
  queue(session, 0, () => {
    if (checkOutcome(session.state)) finishBattle(session);
    else autoAdvanceSelection(session);
  });
  return result;
}

function autoAdvanceSelection(session) {
  const u = selectedUnit(session);
  if (u && !u.acted && !u.ko) return;
  const next = crewToAct(session.state)[0];
  session.ui.selected = next ? next.id : null;
  session.ui.ability = null;
  session.ui.target = null;
  touch(session);
}

export function moveSelected(session, x, y) {
  const u = selectedUnit(session);
  if (!u || u.moved || u.acted) return false;
  const reach = reachableTiles(session.state, u);
  if (!reach.has(key(x, y)) || (x === u.x && y === u.y)) return false;
  const path = pathTo(reach, x, y);
  session.ui.undo = { unitId: u.id, x: u.x, y: u.y };
  const from = { x: u.x, y: u.y };
  u.x = x;
  u.y = y;
  u.moved = true;
  session.ui.target = null;
  const dur = animate(session, u.id, from, path, 0, 0.085);
  session.wait = Math.max(session.wait, dur);
  addLog(session.state, `${unitLabel(u)} moves ${path.length}`, 'info');
  sfx('move');
  touch(session);
  return true;
}

export function undoMove(session) {
  if (!canCommand(session)) return;
  const undo = session.ui.undo;
  if (!undo) return;
  const u = unitById(session.state, undo.unitId);
  if (!u || u.acted) return;
  u.x = undo.x;
  u.y = undo.y;
  u.moved = false;
  session.anims.delete(u.id);
  session.ui.undo = null;
  session.ui.selected = u.id;
  session.ui.target = null;
  addLog(session.state, `${unitLabel(u)} steps back (undo)`, 'info');
  sfx('click');
  touch(session);
}

export function cancel(session) {
  const ui = session.ui;
  if (ui.confirmEnd) ui.confirmEnd = false;
  else if (ui.target) ui.target = null;
  else if (ui.ability) ui.ability = null;
  else if (ui.inspect) ui.inspect = null;
  else ui.selected = null;
  touch(session);
}

/** A click (or Enter) on board tile (x, y). */
export function clickTile(session, x, y) {
  if (!canCommand(session)) return;
  session.ui.confirmEnd = false;
  if (session.ui.ability && targetTile(session, x, y)) return;
  const occupant = unitAt(session.state, x, y);
  const u = selectedUnit(session);
  if (u && !u.moved && !u.acted && !occupant && moveSelected(session, x, y)) return;
  if (occupant) selectUnit(session, occupant.id);
}

/** Tab: the next legal target of the chosen ability, else the next crew member still to act. */
export function cycle(session) {
  if (!canCommand(session)) return;
  const u = selectedUnit(session);
  if (u && session.ui.ability) {
    const targets = abilityTargets(session.state, u, session.ui.ability);
    if (!targets.length) return;
    const i = targets.findIndex((t) => sameTarget(t, session.ui.target));
    session.ui.target = targets[(i + 1) % targets.length];
    session.ui.cursor = { x: session.ui.target.x, y: session.ui.target.y };
    sfx('click');
    touch(session);
    return;
  }
  const crew = crewToAct(session.state);
  if (!crew.length) return;
  const i = crew.findIndex((c) => c.id === session.ui.selected);
  const next = crew[(i + 1) % crew.length];
  selectUnit(session, next.id);
  session.ui.cursor = { x: next.x, y: next.y };
}

/** E: first press asks, second press (or Enter) ends the crew's turn. */
export function requestEndTurn(session) {
  if (!canCommand(session)) return;
  if (!session.ui.confirmEnd) {
    session.ui.confirmEnd = true;
    sfx('click');
    touch(session);
    return;
  }
  endCrewTurn(session);
}

// ------------------------------------------------------------------ the round's sequence

export function endCrewTurn(session) {
  const state = session.state;
  session.ui = { ...session.ui, selected: null, ability: null, target: null, confirmEnd: false, undo: null };
  sfx('end');
  queue(session, 0.7, () => {
    session.banner = { label: 'THE PULL', sub: 'End of round: every iron unit slides toward its magnet', color: '#63d4ff' };
    sfx('pull');
  });
  queue(session, 0.35, () => {
    const events = runPullPhase(state);
    let dur = 0;
    events.forEach((ev, i) => {
      dur = Math.max(dur, showSlide(session, ev, i * 0.28));
    });
    session.trails = { events, until: session.time + dur + 2.5 };
    if (events.some((e) => e.end === 'pit')) setTimeout(() => sfx('fall'), 300);
    if (events.some((e) => e.end === 'crash')) setTimeout(() => sfx('crash'), 250);
    if (events.length === 0) popup(session, state.w / 2, state.h / 2, 'NO IRON IN THE FIELD', '#9fdcff', { size: 18 });
    return dur + 0.2;
  });
  queue(session, 0, () => {
    const kills = state.lastPull?.kills ?? 0;
    session.banner = null;
    if (kills >= 2) {
      session.callout = { label: `CHAIN PULL x${kills}`, sub: `${kills} Ironbound lost to the field`, until: session.time + 1.6 };
      return 1.4;
    }
    return 0;
  });
  queue(session, 0, () => {
    if (checkOutcome(state)) {
      finishBattle(session);
      return 0;
    }
    session.banner = { label: 'IRONBOUND TURN', sub: 'Their blows always land: the intents were exact', color: '#ff6a4a' };
    queueFoes(session);
    return 0.8;
  });
}

function queueFoes(session) {
  const state = session.state;
  const order = foeOrder(state).map((f) => f.id);
  queue(session, 0, () => {
    session.banner = null;
    return 0;
  });
  for (const id of order) {
    queue(session, 0, () => {
      const foe = unitById(state, id);
      if (!foe || foe.ko || state.outcome) return 0;
      const from = { x: foe.x, y: foe.y };
      const res = runFoeAction(state, foe);
      let dur = 0;
      for (const ev of res.events) {
        if (ev.type === 'walk') dur = animate(session, foe.id, from, ev.path, 0, 0.09);
        if (ev.type === 'hit') {
          popup(session, ev.x, ev.y, `-${ev.dmg}`, '#ff6a5a', { delay: dur + 0.05, size: 30, sub: ev.ko ? 'KO' : undefined });
          if (ev.ko) session.fades.push({ id: ev.unit, start: session.time + dur + 0.3 });
          setTimeout(() => sfx('hit'), (dur + 0.05) * 1000);
        }
        if (ev.type === 'skip') popup(session, ev.x, ev.y, 'STUNNED', '#ffd166', { size: 18 });
      }
      checkOutcome(state);
      return dur + 0.45;
    });
  }
  queue(session, 0, () => {
    if (checkOutcome(state)) {
      finishBattle(session);
      return 0;
    }
    const events = endRound(state);
    for (const ev of events) popup(session, ev.x, ev.y, `-${ev.dmg}`, '#ff9a3d', { size: 22, sub: 'BURN' });
    if (state.outcome) {
      finishBattle(session);
      return 0.4;
    }
    session.banner = { label: `ROUND ${state.round}`, sub: 'Crew turn: move, act, then end the turn', color: '#ffc861' };
    const first = crewToAct(state)[0];
    session.ui.selected = first ? first.id : null;
    return 0.9;
  });
  queue(session, 0, () => {
    session.banner = null;
    return 0;
  });
}

function finishBattle(session) {
  const state = session.state;
  session.banner = null;
  session.steps.length = 0;
  session.over = { outcome: state.outcome, at: session.time };
  sfx(state.outcome === 'won' ? 'victory' : 'defeat');
  touch(session);
}

export function crewLeft(session) {
  return crewToAct(session.state).length;
}

export function liveFoes(session) {
  return liveUnits(session.state, 'foe').length;
}
