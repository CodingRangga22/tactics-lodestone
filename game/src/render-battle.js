// Composes one battle frame: scene, diorama board with tints and figures, slide arrows, intents, bubble, popups, then the HUD.
import { TERRAIN, terrainsPresent } from './board-terrain.js';
import { createProjection } from './iso-projection.js';
import { isIron } from './magnet-field.js';
import { key } from './pathfinding.js';
import { COLORS, TERRAIN_TOP } from './palette.js';
import { objectiveTiles } from './objectives.js';
import { drawBoard, drawFieldArcs, drawScene, themeForRegion } from './render-board.js';
import { drawHpBar, drawUnit, figureHeight } from './render-figures.js';
import {
  BANNER_SLOT, LAYOUT, drawAbilityBar, drawBanner, drawCallout, drawContentStrip, drawGauge, drawHints, drawObjective, drawPlanRibbon, drawRightPanel, drawTopBar, drawTurnOrder,
} from './render-ui.js';
import {
  TINTS, bubbleSize, drawEndChip, drawForecastBubble, drawIntentBadge, drawIntentLine, drawPathDots, drawPopup, drawSlideArrows, endChipSize, intentBadgeSize, popupSize, tintTile,
} from './ui-overlays.js';
import { SPOTS_ABOVE, SPOTS_GROUND, createLabelLayout, drawLeader } from './label-layout.js';
import { turnOrderEntries } from './turn-order.js';
import { displayPos, stillShown, fadeAlpha } from './battle-controller.js';
import { liveUnits, unitById, unitLabel } from './units.js';

export const HINT_LINE =
  'Mouse: click crew · click blue tile to move · click target, click again to commit   Keys: arrows + Enter · 1-5 ability · Tab next target · Z undo · E end turn · Esc cancel · L terrain · M mute';

/** The board's projection for this battle (fixed for the battle). */
export function battleProjection(state) {
  const maxH = Math.max(...state.tiles.map((t) => t.h));
  return createProjection(state.w, state.h, maxH, { x: LAYOUT.board.x + 10, y: LAYOUT.board.y, w: LAYOUT.board.w - 20, h: LAYOUT.board.h }, { maxTile: 84, headroom: 96 });
}

function heightAt(state) {
  return (x, y) => state.tiles[y * state.w + x].h;
}

const END_WORD = { pit: 'PIT', sink: 'DEEP WATER', forge: 'FORGE', crash: 'CRASH', wall: 'WALL', ledge: 'LEDGE', brink: 'BRINK', sand: 'SAND', rim: 'RIM' };
const HURT_WORD = { spikes: 'SPIKES', drop: 'FALL', forge: 'FORGE', crash: 'CRASH', wall: 'WALL', ledge: 'LEDGE', brink: 'BRINK' };

/** The words on a slide's end chip, or null when the slide ends quietly. */
function endChipText(unit, ev) {
  const own = ev.hurts.find((hh) => hh.id === ev.unit);
  const why = ev.end === 'ko' ? HURT_WORD[own?.why] ?? 'KO' : END_WORD[ev.end] ?? '';
  if (ev.ko || ev.end === 'pit' || ev.end === 'sink') return { text: `${unitLabel(unit)} KO${why ? ` · ${why}` : ''}`, lethal: true };
  if (own && own.dmg > 0) return { text: `${why} -${own.dmg}`, lethal: false };
  return null;
}

/**
 * Every floating label of the frame, at most one per unit, placed so none touches a figure, an HP bar
 * or another label: the forecast bubble first, then slide-end chips, numbers, and enemy intent badges.
 */
function drawFloatingLabels(ctx, session, view, proj, shown, obstacles, slides, intentByTarget) {
  const { state } = session;
  const t = session.time;
  const h = heightAt(state);
  const s = proj.tw / 60;
  const layout = createLabelLayout(obstacles, { x: LAYOUT.board.x + 4, y: LAYOUT.board.y + 70, w: LAYOUT.board.w - 8, h: LAYOUT.board.h - 74 });
  const labelled = new Set();
  const figureOf = (id) => shown.find((f) => f.u.id === id);
  const barTop = (f) => f.top - 16;

  // 1. The forecast bubble over the target.
  if (view.forecast) {
    const tgt = view.forecast.target;
    const f = tgt.unitId ? figureOf(tgt.unitId) : null;
    const c = proj.center(tgt.x, tgt.y, h(tgt.x, tgt.y));
    const tip = f ? { x: f.x, y: barTop(f) - 2 } : { x: c.sx, y: c.sy - 6 };
    const size = bubbleSize(ctx, view.forecast.bubble.main, view.forecast.bubble.then);
    const box = layout.place(tip.x, tip.y - size.h / 2 - 12, size.w, size.h, [{ dx: 0, dy: 0 }, { dx: 0, dy: -14 }, { dx: size.w / 2 + 10, dy: -8 }, { dx: -size.w / 2 - 10, dy: -8 }, { dx: 0, dy: -30 }], tgt.unitId);
    drawForecastBubble(ctx, box, tip, view.forecast.bubble.main, view.forecast.bubble.then);
    if (tgt.unitId) labelled.add(tgt.unitId);
  }

  // 2. Slide-end chips, each at its own unit's last tile ("RIVET HOUND KO · PIT").
  const chipDone = new Set();
  for (let i = slides.length - 1; i >= 0; i -= 1) {
    const ev = slides[i];
    if (chipDone.has(ev.unit)) continue;
    const unit = unitById(state, ev.unit);
    const chip = unit && endChipText(unit, ev);
    if (!chip) continue;
    chipDone.add(ev.unit);
    const end = ev.path.length ? ev.path[ev.path.length - 1] : ev.from;
    const c = proj.center(end.x, end.y, h(end.x, end.y));
    const size = endChipSize(ctx, chip.text);
    const rect = layout.place(c.sx, c.sy, size.w, size.h, SPOTS_GROUND, ev.unit);
    if (rect.far) drawLeader(ctx, rect, c.sx, c.sy - 4);
    drawEndChip(ctx, rect, chip.text, chip.lethal, (ix, iy) => drawUnit(ctx, { ...unit, ko: false }, ix, iy, { s: unit.side === 'crew' ? 0.2 : 0.24, face: 1 }));
    labelled.add(ev.unit);
  }

  // 3. Numbers and words that float over a unit: only the newest one per unit is shown.
  const newest = new Map();
  const loose = [];
  for (const p of session.popups) {
    const age = t - p.born;
    if (age < 0 || age > p.life) continue;
    if (!p.unit) loose.push(p);
    else if (!newest.has(p.unit) || newest.get(p.unit).born <= p.born) newest.set(p.unit, p);
  }
  for (const [id, p] of newest) {
    const f = figureOf(id);
    const unit = unitById(state, id);
    let ax;
    let ay;
    if (f) {
      ax = f.x;
      ay = barTop(f) - 6;
    } else {
      const c = proj.center(unit.x, unit.y, h(unit.x, unit.y));
      ax = c.sx;
      ay = c.sy - 30;
    }
    const size = popupSize(ctx, p);
    const rise = Math.min(1, (t - p.born) / 0.35) * 4;
    const rect = layout.place(ax, ay - size.h / 2 - rise, size.w, size.h, SPOTS_ABOVE, id);
    if (rect.far) drawLeader(ctx, rect, ax, ay + 4);
    drawPopup(ctx, p, rect, t);
    labelled.add(id);
  }
  for (const p of loose) {
    const c = proj.center(p.tx, p.ty, h(Math.round(p.tx), Math.round(p.ty)));
    const size = popupSize(ctx, p);
    drawPopup(ctx, p, layout.place(c.sx, c.sy - 40, size.w, size.h, SPOTS_ABOVE), t);
  }

  // 4. Enemy intent badges on the crew they will strike, where nothing else already speaks for that unit.
  for (const f of shown) {
    const intent = intentByTarget.get(f.u.id);
    if (!intent || f.u.side !== 'crew' || labelled.has(f.u.id)) continue;
    const size = intentBadgeSize(ctx, intent.dmg);
    const rect = layout.place(f.x, barTop(f) - 12, size.w, size.h, SPOTS_ABOVE, f.u.id);
    if (rect.far) drawLeader(ctx, rect, f.x, barTop(f));
    drawIntentBadge(ctx, rect, intent.dmg, intent.dmg >= intent.hp);
  }
}

/** Draw the battle screen; fills `regions` with clickable HUD rects and `hitboxes` with figure boxes. */
export function drawBattle(ctx, session, view, proj, regions, hitboxes) {
  const { state, ui } = session;
  const t = session.time;
  drawScene(ctx, LAYOUT.width, LAYOUT.height, themeForRegion(state.region));

  const sel = ui.selected ? unitById(state, ui.selected) : null;
  const pathKeys = new Set((view.path ?? []).map((p) => key(p.x, p.y)));
  const tKey = ui.target ? key(ui.target.x, ui.target.y) : '';
  const cursorKey = ui.cursor ? key(ui.cursor.x, ui.cursor.y) : '';
  const allyTarget = ui.ability && ['ally', 'self'].includes(view.abilityTargetKind);

  // Figures, grouped by the tile that decides their draw order (the front-most tile they touch).
  const byTile = new Map();
  const shown = [];
  for (const u of state.units) {
    if (!stillShown(session, u)) continue;
    const p = displayPos(session, u);
    const ox = Math.ceil(p.x - 1e-6);
    const oy = Math.ceil(p.y - 1e-6);
    const k = key(Math.min(state.w - 1, ox), Math.min(state.h - 1, oy));
    if (!byTile.has(k)) byTile.set(k, []);
    byTile.get(k).push({ u, p });
  }
  const foesAlive = liveUnits(state, 'foe');
  const crewAlive = liveUnits(state, 'crew');
  const h = heightAt(state);
  const goalKeys = new Set(objectiveTiles(state).map((t) => key(t.x, t.y)));

  drawBoard(ctx, state, proj, {
    tileOverlay(x, y, pts) {
      const k = key(x, y);
      if (goalKeys.has(k)) tintTile(ctx, pts, TINTS.goal);
      if (k === tKey) tintTile(ctx, pts, TINTS.chosen);
      else if (view.targetKeys.has(k)) tintTile(ctx, pts, allyTarget ? TINTS.targetAlly : TINTS.target);
      else if (pathKeys.has(k)) tintTile(ctx, pts, TINTS.path);
      else if (view.reach && view.reach.has(k) && !(sel && sel.x === x && sel.y === y)) tintTile(ctx, pts, TINTS.move);
      else if (view.rangeKeys.has(k)) tintTile(ctx, pts, TINTS.reach);
      if (k === cursorKey) tintTile(ctx, pts, TINTS.cursor);
    },
    onTile(x, y) {
      const list = byTile.get(key(x, y));
      if (!list) return;
      for (const { u, p } of list) {
        const z = h(Math.round(p.x), Math.round(p.y));
        const c = proj.center(p.x, p.y, z);
        const s = proj.tw / 60;
        const opp = u.side === 'crew' ? foesAlive : crewAlive;
        let face = u.side === 'crew' ? 1 : -1;
        if (opp.length) {
          let best = opp[0];
          for (const o of opp) if (Math.abs(o.x - u.x) + Math.abs(o.y - u.y) < Math.abs(best.x - u.x) + Math.abs(best.y - u.y)) best = o;
          const bc = proj.center(best.x, best.y, 0);
          face = bc.sx < c.sx ? -1 : 1;
        }
        drawUnit(ctx, u, c.sx, c.sy, {
          s,
          face,
          selected: sel && sel.id === u.id,
          carrying: state.lodestone && state.lodestone.carrier === u.id,
          alpha: Math.min(p.alpha, fadeAlpha(session, u)) * (u.side === 'crew' && u.acted && state.phase === 'crew' ? 0.86 : 1),
          sink: p.sink,
          ironGlow: u.side === 'crew' && isIron(u),
        });
        const top = c.sy - figureHeight(u) * s * (u.boss ? 1.3 : 1);
        shown.push({ u, x: c.sx, y: c.sy, top, alpha: p.alpha });
        hitboxes.push({ unitId: u.id, x: c.sx - 22 * s, y: top, w: 44 * s, h: c.sy - top + 6 });
      }
    },
  }, t);

  drawFieldArcs(ctx, proj, state, t);

  // Predicted slides (the pull, or the planned action's own shove / hook first).
  const planned = view.forecast ? view.forecast.nowEvents.filter((e) => e.type === 'slide').map((e) => e.event) : [];
  const trails = session.trails && session.time < session.trails.until ? session.trails.events : [];
  const slides = [...planned, ...view.pullEvents, ...trails];
  drawSlideArrows(ctx, proj, slides, h, t);

  // Path dots for a hovered move.
  if (view.path && view.path.length) drawPathDots(ctx, view.path.map((p) => {
    const c = proj.center(p.x, p.y, h(p.x, p.y) + 0.05);
    return { x: c.sx, y: c.sy };
  }));

  // Enemy intents: a dashed line from where each foe will stand to its victim, and a badge.
  const intentByTarget = new Map();
  for (const it of view.intents) {
    if (!it.target) continue;
    const victim = unitById(view.pullState, it.target);
    const foe = unitById(state, it.foe);
    if (!victim || !foe) continue;
    const from = proj.center(it.moveTo.x, it.moveTo.y, h(it.moveTo.x, it.moveTo.y));
    const to = proj.center(victim.x, victim.y, h(victim.x, victim.y));
    drawIntentLine(ctx, { x: from.sx, y: from.sy - 20 }, { x: to.sx, y: to.sy - 24 }, it.moveTo.x !== foe.x || it.moveTo.y !== foe.y ? { x: from.sx, y: from.sy, rx: proj.tw * 0.32, ry: proj.th * 0.32 } : null);
    const prev = intentByTarget.get(victim.id) ?? { dmg: 0, hp: victim.hp };
    intentByTarget.set(victim.id, { dmg: prev.dmg + it.dmg, hp: victim.hp });
  }

  // One HP bar per unit at a fixed offset above its head, back to front, after the board.
  shown.sort((a, b) => a.y - b.y);
  const obstacles = [];
  for (const f of shown) {
    obstacles.push({ x: f.x - 16 * (proj.tw / 60), y: f.top + 4, w: 32 * (proj.tw / 60), h: f.y - f.top - 4, owner: f.u.id, kind: 'figure' });
    if (f.u.ko && f.alpha < 0.5) continue;
    const preview = view.forecast && view.forecast.target.unitId === f.u.id ? Math.max(0, f.u.hp - Math.round((view.forecast.dmgMin + view.forecast.dmgMax) / 2)) : undefined;
    const bar = drawHpBar(ctx, f.u, f.x, f.top, { iron: isIron(f.u) && f.u.side === 'crew', preview, done: f.u.side === 'crew' && f.u.acted && state.phase === 'crew' });
    obstacles.push({ ...bar, owner: f.u.id, kind: 'bar' });
  }
  drawFloatingLabels(ctx, session, view, proj, shown, obstacles, slides, intentByTarget);

  // ---------------------------------------------------------------- HUD
  drawTopBar(ctx, state, `BATTLE ${state.index + 1} OF ${state.of} · ${state.title.toUpperCase()}`);
  drawTurnOrder(ctx, turnOrderEntries(state), state, regions);
  drawGauge(ctx, view.field, LAYOUT.board.x + 10, LAYOUT.board.y + 4);
  drawObjective(ctx, state, liveUnits(state, 'foe').length, LAYOUT.board.x + LAYOUT.board.w - 246, LAYOUT.board.y + 4);
  // The terrain key lives in the right panel (L or a click opens it), never on the board.
  const legend = terrainsPresent(state)
    .filter((k) => !['stone', 'moss'].includes(k))
    .map((k) => ({ name: TERRAIN[k].name, legend: TERRAIN[k].legend, color: TERRAIN_TOP[k] }));
  const intentNote = view.busy ? (state.phase === 'foe' ? 'The Ironbound are acting' : 'Resolving the round') : 'No Ironbound left to act';
  drawRightPanel(ctx, {
    state, cardUnit: view.cardUnit, forecast: view.forecast, intents: view.intents, intentNote, pullChain: view.pullChain, idleText: view.idleText,
    pullReport: view.pullReport, busyNote: view.busyNote, legend, legendOpen: !!ui.legendOpen,
    lastMiss: view.lastMiss, coverMiss: view.coverMiss,
  }, regions);
  drawAbilityBar(ctx, { abilities: view.abilities, canUndo: !!ui.undo && !view.busy, confirmEnd: ui.confirmEnd, crewLeft: view.crewLeft }, regions);
  if (view.plan) drawPlanRibbon(ctx, view.plan);
  if (session.showStrip) drawContentStrip(ctx);
  else drawHints(ctx, HINT_LINE);
  const calloutOn = session.callout && session.time < session.callout.until;
  if (calloutOn) drawCallout(ctx, session.callout.label, session.callout.sub, BANNER_SLOT.x, BANNER_SLOT.y + 4);
  else if (view.callout && !ui.confirmEnd) drawCallout(ctx, view.callout.label, view.callout.sub, BANNER_SLOT.x, BANNER_SLOT.y + 4);
  else if (session.banner) drawBanner(ctx, session.banner.label, session.banner.sub, session.banner.color);
  if (ui.confirmEnd) drawBanner(ctx, 'END THE CREW TURN?', `${view.crewLeft} crew still to act · E or Enter confirms · Esc cancels`, COLORS.gold);
}
