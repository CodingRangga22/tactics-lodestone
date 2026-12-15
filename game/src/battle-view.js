// Derives what the battle screen shows from the state and the player's selection: ranges, targets, forecast, pull arrows, intents, gauge.
import { ABILITIES, abilityBlocker, abilityTargets } from './abilities.js';
import { cloneState } from './battle-state.js';
import { CLASSES } from './classes.js';
import { forecastAction, forecastPull, slidePhrase } from './combat-forecast.js';
import { damageRange, hitChance } from './combat-math.js';
import { planIntents } from './enemy-ai.js';
import { describeField } from './magnet-field.js';
import { key, pathTo, reachableTiles } from './pathfinding.js';
import { isBusy, crewLeft } from './battle-controller.js';
import { unitById, unitLabel } from './units.js';

let memo = { key: '', view: null };

/**
 * The one big line on an ability card: "95% · 3-5 DMG", or the status it leaves, or the effect.
 * Against the forecast target both numbers are the real ones for that target (hit modifiers and
 * damage bonuses included); otherwise they are the ability's own base numbers.
 */
function abilityBig(state, sel, ab, victim) {
  const hit = ab.hit ? `${victim ? hitChance(state, sel, ab, victim).chance : ab.hit}%` : 'SURE';
  let effect;
  if (ab.dmg) {
    const range = victim ? damageRange(state, sel, ab, victim) : { min: ab.dmg[0], max: ab.dmg[1] };
    effect = `${range.min === range.max ? range.min : `${range.min}-${range.max}`} DMG`;
  } else if (ab.status) effect = ab.status.id.toUpperCase();
  else if (ab.heal) effect = `+${ab.heal} HP`;
  else effect = ab.kind.toUpperCase();
  return `${hit} · ${effect}`;
}

const PULL_END_WORD = { pit: 'INTO THE PIT', sink: 'INTO DEEP WATER', forge: 'INTO THE FORGE' };

/**
 * The predicted outcome in one shout for the sky over the board, counted from the forecast pull
 * itself: "1 INTO THE PIT!" with who and the odds beneath. Null when the pull ends nobody.
 */
function forecastCallout(f) {
  const lethal = f.pull.filter((e) => e.ko && unitById(f.sim, e.unit).side === 'foe');
  if (!lethal.length) return null;
  const ends = new Set(lethal.map((e) => e.end));
  const label = ends.size === 1 && PULL_END_WORD[lethal[0].end]
    ? `${lethal.length} ${PULL_END_WORD[lethal[0].end]}!`
    : `${lethal.length} IRON KO!`;
  const who = lethal.map((e) => unitLabel(unitById(f.sim, e.unit))).join(' + ');
  return { label, sub: `${who} · ${f.hit}% HIT · KILL ${f.kill}%` };
}

/**
 * The whole turn on one ribbon, spelled from the forecast and the exact intents after it:
 * "PLAN: SLING STONE -4 -> END OF ROUND PULL -> IRON GOLEM INTO THE PIT -> FOES ANSWER -4".
 */
function planRibbon(f, intents) {
  const parts = [`PLAN: ${f.abName.toUpperCase()}${f.midDmg ? ` -${f.midDmg}` : ''}`];
  const lethal = f.pull.filter((e) => e.ko && unitById(f.sim, e.unit).side === 'foe');
  if (f.pull.length) parts.push('END OF ROUND PULL');
  for (const e of lethal.slice(0, 2)) {
    parts.push(`${unitLabel(unitById(f.sim, e.unit))} ${PULL_END_WORD[e.end] ?? 'KO'}`);
  }
  if (lethal.length > 2) parts.push(`+${lethal.length - 2} MORE KO`);
  const answer = intents.filter((i) => i.target);
  if (answer.length) {
    const total = answer.reduce((sum, i) => sum + i.dmg, 0);
    parts.push(`FOES ANSWER -${total}${answer.some((i) => i.kills) ? ' KO' : ''}`);
  } else parts.push('NO FOE ANSWER');
  return parts.join(' -> ');
}

/** The pull alone, spelled out: "SUNSTEP PYLON: RIVET HOUND PULLED 2 INTO PIT -> ...". */
export function pullChainText(state, events) {
  if (!events.length) return 'No iron is in reach of a live magnet: nothing slides this round.';
  return events
    .slice(0, 5)
    .map((e) => `${unitLabel(unitById(state, e.unit))} ${slidePhrase(e)}`)
    .join(' -> ') + (events.length > 5 ? ` -> +${events.length - 5} more` : '');
}

/**
 * Everything the battle screen needs this frame. Recomputed only when the board, the selection,
 * the chosen target or the hovered move tile changes.
 */
export function battleView(session) {
  const { state, ui } = session;
  const busy = isBusy(session);
  const sel = ui.selected ? unitById(state, ui.selected) : null;
  const hoverKey = ui.hover ? key(ui.hover.x, ui.hover.y) : '';
  const tKey = ui.target ? key(ui.target.x, ui.target.y) : '';
  const memoKey = [session.id, session.version, ui.selected, ui.ability, tKey, hoverKey, ui.inspect, busy, state.phase, state.log.length, state.lastMiss ? `${state.lastMiss.roll}/${state.lastMiss.chance}` : '', session.cover ? 'cover' : ''].join('|');
  if (memo.key === memoKey && memo.view) return memo.view;

  const view = {
    busy,
    reach: null,
    path: null,
    targets: [],
    targetKeys: new Set(),
    rangeKeys: new Set(),
    forecast: null,
    pullEvents: [],
    pullState: state,
    intents: [],
    field: describeField(state),
    abilities: [],
    cardUnit: ui.inspect ? unitById(state, ui.inspect) : sel,
    pullChain: '',
    idleText: '',
    crewLeft: crewLeft(session),
    lastMiss: state.lastMiss ?? null,
    coverMiss: !!(session.cover && state.lastMiss),
    callout: null,
    plan: '',
  };
  const planning = !busy && state.phase === 'crew' && !state.outcome;

  let preview = state;
  if (planning && sel && !sel.acted) {
    if (!sel.moved) {
      view.reach = reachableTiles(state, sel);
      if (ui.hover && view.reach.has(hoverKey) && !ui.ability) {
        view.path = pathTo(view.reach, ui.hover.x, ui.hover.y);
        if (view.path.length) {
          preview = cloneState(state);
          const pu = unitById(preview, sel.id);
          pu.x = ui.hover.x;
          pu.y = ui.hover.y;
        }
      }
    }
    if (ui.ability) {
      const ab = ABILITIES[ui.ability];
      view.abilityTargetKind = ab.target;
      view.targets = abilityTargets(state, sel, ui.ability);
      for (const t of view.targets) view.targetKeys.add(key(t.x, t.y));
      for (let y = 0; y < state.h; y += 1) {
        for (let x = 0; x < state.w; x += 1) {
          const d = Math.abs(x - sel.x) + Math.abs(y - sel.y);
          if (d >= ab.range[0] && d <= ab.range[1] && (!ab.line || x === sel.x || y === sel.y)) view.rangeKeys.add(key(x, y));
        }
      }
      if (ui.target) {
        const f = forecastAction(state, sel.id, ui.ability, ui.target);
        const victim = ui.target.unitId ? unitById(state, ui.target.unitId) : null;
        f.title = `${ab.name.toUpperCase()} -> ${victim ? unitLabel(victim) : ui.target.magnetId ? 'MAGNET' : 'TILE'}`;
        view.forecast = f;
        view.pullEvents = f.pull;
        view.pullState = f.sim;
      } else {
        view.idleText = view.targets.length
          ? `${ab.name}: ${ab.desc} Click a highlighted target (or Tab) to forecast it; click it again or press Enter to commit.`
          : `${ab.name}: no target in reach from here. Move first, or pick another ability.`;
      }
    } else {
      view.idleText = sel.moved
        ? `${sel.name} has moved. Pick an ability (1-${sel.abilities.length}) or end the turn.`
        : `${sel.name}: click a blue tile to move, or pick an ability (1-${sel.abilities.length}).`;
    }
  } else if (planning) {
    view.idleText = 'Click a crew member who has not acted, or press Tab. E ends the turn.';
  }

  if (planning && !view.forecast) {
    const fp = forecastPull(preview);
    view.pullEvents = fp.events;
    view.pullState = fp.sim;
    view.field = describeField(preview);
    view.pullChain = pullChainText(preview, fp.events);
  }
  if (planning) view.intents = planIntents(view.pullState).intents;
  if (view.forecast) {
    view.callout = forecastCallout(view.forecast);
    view.plan = planRibbon(view.forecast, view.intents);
  }

  // While the pull and the Ironbound play out, the panel reports what the pull just did.
  if (!planning && state.lastPull && state.phase !== 'crew') {
    const lp = state.lastPull;
    view.pullReport = {
      title: `ROUND ${lp.round} PULL · ${lp.kills} IRONBOUND LOST`,
      lines: lp.events.filter((e) => e.path.length || e.ko || e.hurts.length).map((e) => `${unitLabel(unitById(state, e.unit))} ${slidePhrase(e)}`),
    };
    view.busyNote = 'The pull, then the Ironbound, play out. Each foe acts exactly as its intent said; controls return next round.';
  }

  // Ability cards for the selected crew member.
  if (sel) {
    view.abilities = sel.abilities.slice(0, 5).map((abId) => {
      const ab = ABILITIES[abId];
      const blocker = abilityBlocker(state, sel, abId);
      const victim = !blocker && ui.target && ui.ability === abId && ui.target.unitId ? unitById(state, ui.target.unitId) : null;
      return { id: abId, name: ab.name, icon: ab.icon, big: abilityBig(state, sel, ab, victim), disabled: !!blocker || !planning, reason: blocker || 'wait', selected: ui.ability === abId };
    });
  }
  view.cls = sel ? CLASSES[sel.kind] : null;
  memo = { key: memoKey, view };
  return view;
}
