// Composes one battle frame: scene, diorama board with tints and figures, slide arrows, intents, bubble, popups, then the HUD.
import { TERRAIN, terrainsPresent } from './board-terrain.js';
import { createProjection } from './iso-projection.js';
import { isIron } from './magnet-field.js';
import { key } from './pathfinding.js';
import { COLORS, TERRAIN_TOP } from './palette.js';
import { drawBoard, drawFieldArcs, drawScene } from './render-board.js';
import { drawHpBar, drawUnit, figureHeight } from './render-figures.js';
import {
  BANNER_SLOT, LAYOUT, drawAbilityBar, drawBanner, drawCallout, drawGauge, drawHints, drawLegend, drawObjective, drawRightPanel, drawTopBar, drawTurnOrder,
} from './render-ui.js';
import { TINTS, drawForecastBubble, drawIntentBadge, drawIntentLine, drawPathDots, drawPopups, drawSlideArrows, tintTile } from './ui-overlays.js';
import { turnOrderEntries } from './turn-order.js';
import { displayPos, stillShown, fadeAlpha } from './battle-controller.js';
import { liveUnits, unitById } from './units.js';

export const HINT_LINE =
  'Mouse: click crew · click blue tile to move · click target, click again to commit   Keys: arrows + Enter · 1-5 ability · Tab next target · Z undo · E end turn · Esc cancel · M mute';

const END_LABEL = { pit: 'PIT', sink: 'SINKS', forge: 'FORGE', crash: 'CRASH', wall: 'WALL', ledge: 'LEDGE', ko: 'KO', brink: 'BRINK' };

/** The board's projection for this battle (fixed for the battle). */
export function battleProjection(state) {
  const maxH = Math.max(...state.tiles.map((t) => t.h));
  return createProjection(state.w, state.h, maxH, { x: LAYOUT.board.x + 10, y: LAYOUT.board.y, w: LAYOUT.board.w - 20, h: LAYOUT.board.h }, { maxTile: 84 });
}

function heightAt(state) {
  return (x, y) => state.tiles[y * state.w + x].h;
}

/** Draw the battle screen; fills `regions` with clickable HUD rects and `hitboxes` with figure boxes. */
export function drawBattle(ctx, session, view, proj, regions, hitboxes) {
  const { state, ui } = session;
  const t = session.time;
  drawScene(ctx, LAYOUT.width, LAYOUT.height, state.region.includes('Dock') ? 'docks' : 'quarry');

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

  drawBoard(ctx, state, proj, {
    tileOverlay(x, y, pts) {
      const k = key(x, y);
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
  drawSlideArrows(ctx, proj, [...planned, ...view.pullEvents, ...trails], h, (ev) => (END_LABEL[ev.end] ?? '') + (ev.ko && !['pit', 'sink', 'ko'].includes(ev.end) ? ' KO' : ''), t);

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

  // HP bars above every figure, back to front, after the board so nothing hides them.
  shown.sort((a, b) => a.y - b.y);
  for (const f of shown) {
    if (f.u.ko && f.alpha < 0.5) continue;
    const preview = view.forecast && view.forecast.target.unitId === f.u.id ? Math.max(0, f.u.hp - Math.round((view.forecast.dmgMin + view.forecast.dmgMax) / 2)) : undefined;
    drawHpBar(ctx, f.u, f.x, f.top, { iron: isIron(f.u) && f.u.side === 'crew', preview, done: f.u.side === 'crew' && f.u.acted && state.phase === 'crew' });
    const intent = intentByTarget.get(f.u.id);
    if (intent && f.u.side === 'crew') drawIntentBadge(ctx, f.x + 2, f.top - 30, intent.dmg, intent.dmg >= intent.hp);
  }

  // Forecast bubble over the target.
  if (view.forecast) {
    const tgt = view.forecast.target;
    const victim = tgt.unitId ? shown.find((f) => f.u.id === tgt.unitId) : null;
    let bx;
    let by;
    if (victim) {
      bx = victim.x;
      by = victim.top - 26;
    } else {
      const c = proj.center(tgt.x, tgt.y, h(tgt.x, tgt.y));
      bx = c.sx;
      by = c.sy - 60;
    }
    drawForecastBubble(ctx, bx, by, view.forecast.bubble.main, view.forecast.bubble.then);
  }

  // Popups (damage, MISS and its reason, consequences).
  const projected = session.popups.map((p) => {
    const c = proj.center(p.tx, p.ty, h(Math.round(p.tx), Math.round(p.ty)));
    // Float above the HP bar so a number never sits on a figure.
    return { ...p, x: c.sx, y: c.sy - proj.tw * 1.55, born: p.born };
  });
  drawPopups(ctx, projected, t);

  // ---------------------------------------------------------------- HUD
  drawTopBar(ctx, state, `BATTLE ${state.index + 1} OF ${state.of} · ${state.title.toUpperCase()}`);
  drawTurnOrder(ctx, turnOrderEntries(state), state, regions);
  drawGauge(ctx, view.field, LAYOUT.board.x + 10, LAYOUT.board.y + 4);
  drawObjective(ctx, state, liveUnits(state, 'foe').length, LAYOUT.board.x + LAYOUT.board.w - 246, LAYOUT.board.y + 4);
  const legend = terrainsPresent(state)
    .filter((k) => !['stone', 'moss'].includes(k))
    .map((k) => ({ name: TERRAIN[k].name, legend: TERRAIN[k].legend, color: TERRAIN_TOP[k] }));
  drawLegend(ctx, legend, LAYOUT.board.x + 10, LAYOUT.board.y + LAYOUT.board.h - 6);
  const intentNote = view.busy ? (state.phase === 'foe' ? 'The Ironbound are acting' : 'Resolving the round') : 'No Ironbound left to act';
  drawRightPanel(ctx, { state, cardUnit: view.cardUnit, forecast: view.forecast, intents: view.intents, intentNote, pullChain: view.pullChain, idleText: view.idleText, pullReport: view.pullReport, busyNote: view.busyNote });
  drawAbilityBar(ctx, { abilities: view.abilities, canUndo: !!ui.undo && !view.busy, confirmEnd: ui.confirmEnd, crewLeft: view.crewLeft }, regions);
  drawHints(ctx, HINT_LINE);
  const calloutOn = session.callout && session.time < session.callout.until;
  if (calloutOn) drawCallout(ctx, session.callout.label, session.callout.sub, BANNER_SLOT.x, BANNER_SLOT.y + 4);
  else if (session.banner) drawBanner(ctx, session.banner.label, session.banner.sub, session.banner.color);
  if (ui.confirmEnd) drawBanner(ctx, 'END THE CREW TURN?', `${view.crewLeft} crew still to act · E or Enter confirms · Esc cancels`, COLORS.gold);
}
