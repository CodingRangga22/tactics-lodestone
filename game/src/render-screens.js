// The screens around the battles: title (diorama, menu, content strip) and the victory / defeat card.
import { ABILITY_COUNT } from './abilities.js';
import { BATTLE_COUNT } from './battles.js';
import { CLASS_COUNT } from './classes.js';
import { BOSS_COUNT, ENEMY_COUNT } from './enemies.js';
import { TERRAIN_COUNT } from './board-terrain.js';
import { STATUS_COUNT } from './statuses.js';
import { DIFFICULTY_IDS, DIFFICULTIES } from './battle-state.js';
import { RULE_SENTENCE } from './magnet-field.js';
import { COLORS, alpha } from './palette.js';
import { drawBoard, drawFieldArcs, drawScene, drawHorseshoe } from './render-board.js';
import { drawUnit } from './render-figures.js';
import { LAYOUT, panel, rr, text, wrap } from './render-ui.js';
import { createProjection } from './iso-projection.js';

/** The honest content counts, read from the data tables themselves. */
export function contentStrip() {
  const parts = [`${BATTLE_COUNT} BATTLES`, `${CLASS_COUNT} CLASSES`, `${ABILITY_COUNT} ABILITIES`, `${ENEMY_COUNT} IRONBOUND`];
  if (BOSS_COUNT) parts.push(`${BOSS_COUNT} BOSSES`);
  parts.push(`${TERRAIN_COUNT} TERRAIN`, `${STATUS_COUNT} STATUSES`, `${DIFFICULTY_IDS.length} DIFFICULTIES`);
  return parts.join(' · ');
}

function drawStrip(ctx, y) {
  const s = contentStrip();
  ctx.fillStyle = 'rgba(24,20,22,0.85)';
  ctx.fillRect(0, y, LAYOUT.width, 30);
  ctx.fillStyle = alpha(COLORS.gold, 0.6);
  ctx.fillRect(0, y, LAYOUT.width, 1);
  text(ctx, s, LAYOUT.width / 2, y + 20, { size: 14, color: COLORS.gold, align: 'center' });
}

/** A whole board drawn as a diorama with its figures (title screen, menus). */
export function drawDiorama(ctx, state, region, time) {
  const maxH = Math.max(...state.tiles.map((t) => t.h));
  const proj = createProjection(state.w, state.h, maxH, region, { headroom: 60, maxTile: 80 });
  drawBoard(ctx, state, proj, {
    onTile(x, y) {
      for (const u of state.units) {
        if (u.ko || u.x !== x || u.y !== y) continue;
        const c = proj.center(x, y, state.tiles[y * state.w + x].h);
        drawUnit(ctx, u, c.sx, c.sy, { s: proj.tw / 60, face: u.side === 'crew' ? 1 : -1, carrying: state.lodestone?.carrier === u.id });
      }
    },
  }, time);
  drawFieldArcs(ctx, proj, state, time);
  return proj;
}

/** Title: the diorama, the name and rule, the menu and the content strip. */
export function drawTitle(ctx, model, regions) {
  drawScene(ctx, LAYOUT.width, LAYOUT.height, 'quarry');
  drawDiorama(ctx, model.demo, { x: 330, y: 150, w: 930, h: 600 }, model.time);
  // Title block.
  ctx.fillStyle = 'rgba(24,20,22,0.78)';
  rr(ctx, 28, 36, 420, 172, 12);
  ctx.fill();
  drawHorseshoe(ctx, 74, 112, 58, false);
  text(ctx, 'LODESTONE', 116, 98, { size: 58, color: COLORS.gold });
  text(ctx, 'an isometric tactics game of magnets and pits', 118, 124, { size: 14, color: COLORS.creamDim, weight: '600' });
  const lines = wrap(ctx, RULE_SENTENCE, 380, `bold 16px Bahnschrift`);
  lines.forEach((l, i) => text(ctx, l, 48, 158 + i * 22, { size: 16, color: COLORS.cream }));
  // Menu.
  const items = model.menu;
  const mx = 40;
  let my = 236;
  items.forEach((item, i) => {
    const on = i === model.menuIndex;
    panel(ctx, mx, my, 360, 46, { fill: on ? 'rgba(110,70,26,0.95)' : 'rgba(33,30,34,0.86)', edge: on ? COLORS.gold : COLORS.panelEdge });
    text(ctx, item.label, mx + 16, my + 29, { size: 19, color: on ? '#fff4dc' : COLORS.cream });
    if (item.sub) text(ctx, item.sub, mx + 348, my + 29, { size: 12, color: COLORS.creamDim, align: 'right', narrow: true });
    regions.push({ x: mx, y: my, w: 360, h: 46, action: { type: 'menu', index: i } });
    my += 54;
  });
  text(ctx, `Difficulty: ${DIFFICULTIES[model.difficulty].name}  (D to change)`, mx + 4, my + 18, { size: 13, color: COLORS.creamDim });
  text(ctx, 'Up / Down and Enter, or click · M mute', mx + 4, my + 38, { size: 12, color: COLORS.muted });
  drawStrip(ctx, LAYOUT.height - 30);
}

/** The victory / defeat card over the finished battle. */
export function drawResult(ctx, model, regions) {
  const { state, outcome } = model;
  ctx.fillStyle = 'rgba(15,10,10,0.5)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  const w = 520;
  const h = 330;
  const x = (LAYOUT.width - w) / 2;
  const y = 170;
  panel(ctx, x, y, w, h, { fill: 'rgba(33,28,30,0.97)', edge: outcome === 'won' ? COLORS.gold : COLORS.bad, r: 14 });
  text(ctx, outcome === 'won' ? 'VICTORY' : 'DEFEAT', x + w / 2, y + 62, { size: 48, color: outcome === 'won' ? COLORS.gold : COLORS.bad, align: 'center' });
  text(ctx, `${state.title} · round ${state.round}`, x + w / 2, y + 90, { size: 15, color: COLORS.creamDim, align: 'center' });
  const st = state.stats;
  const rows = [
    ['Ironbound down', st.foesDown],
    ['Lost to the field (pits, water, forge, crashes)', st.pullKills],
    ['Biggest chain pull', st.biggestChain],
    ['Crew lost', st.crewLost],
    ['Hits / misses', `${st.hits} / ${st.misses}`],
  ];
  rows.forEach(([label, v], i) => {
    text(ctx, label, x + 40, y + 132 + i * 26, { size: 14, color: COLORS.cream, weight: '600' });
    text(ctx, `${v}`, x + w - 40, y + 132 + i * 26, { size: 16, color: COLORS.gold, align: 'right' });
  });
  const buttons = model.buttons;
  const bw = (w - 40 - (buttons.length - 1) * 10) / buttons.length;
  buttons.forEach((b, i) => {
    const bx = x + 20 + i * (bw + 10);
    const by = y + h - 64;
    const on = i === model.index;
    panel(ctx, bx, by, bw, 44, { fill: on ? 'rgba(110,70,26,0.95)' : 'rgba(50,44,46,0.95)', edge: on ? COLORS.gold : COLORS.panelEdge });
    text(ctx, b.label, bx + bw / 2, by + 28, { size: 16, color: COLORS.cream, align: 'center' });
    regions.push({ x: bx, y: by, w: bw, h: 44, action: { type: 'result', index: i } });
  });
}
