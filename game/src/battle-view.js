// Derives what the battle screen shows from the state and the player's selection: ranges, targets, forecast, pull arrows, intents, gauge.
import { ABILITIES, abilityBlocker, abilityTargets } from './abilities.js';
import { cloneState } from './battle-state.js';
import { CLASSES } from './classes.js';
import { forecastAction, forecastPull, slidePhrase } from './combat-forecast.js';
import { hitChance } from './combat-math.js';
import { planIntents } from './enemy-ai.js';
import { describeField } from './magnet-field.js';
import { key, pathTo, reachableTiles } from './pathfinding.js';
import { isBusy, crewLeft } from './battle-controller.js';
import { unitById, unitLabel } from './units.js';

let memo = { key: '', view: null };

function abilityLine(ab) {
  const r = ab.range[0] === ab.range[1] ? `R${ab.range[0]}` : `R${ab.range[0]}-${ab.range[1]}`;
  const dmg = ab.dmg ? `${ab.dmg[0] === ab.dmg[1] ? ab.dmg[0] : `${ab.dmg[0]}-${ab.dmg[1]}`} DMG` : '';
  const hit = ab.hit ? `${ab.hit}%` : 'SURE';
  return { line1: [dmg || ab.kind.toUpperCase(), r, hit].join(' · '), line2: ab.desc };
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
  const memoKey = [session.id, session.version, ui.selected, ui.ability, tKey, hoverKey, ui.inspect, busy, state.phase, state.log.length].join('|');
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
      const lines = abilityLine(ab);
      let line1 = lines.line1;
      if (!blocker && ui.target && ui.ability === abId && ui.target.unitId) {
        const victim = unitById(state, ui.target.unitId);
        if (ab.hit) line1 = `${lines.line1.split(' · ')[0]} · ${hitChance(state, sel, ab, victim).chance}% now`;
      }
      return { id: abId, name: ab.name, icon: ab.icon, line1, line2: lines.line2, disabled: !!blocker || !planning, reason: blocker || 'wait', selected: ui.ability === abId };
    });
  }
  view.cls = sel ? CLASSES[sel.kind] : null;
  memo = { key: memoKey, view };
  return view;
}
