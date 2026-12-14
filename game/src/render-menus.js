// The campaign screens: crew select (ten class cards, pick five) and the route map with the camp's scrap upgrades.
import { ABILITIES } from './ability-data.js';
import { DIFFICULTIES } from './battle-state.js';
import { BATTLES, BATTLE_COUNT, REGIONS, battleName } from './battles.js';
import { CREW_SIZE, ROSTER, UPGRADES, UPGRADE_IDS, battleOpen, crewBonus, upgradeBlocker } from './campaign.js';
import { CLASSES, weightNote, weightPips } from './classes.js';
import { contentStrip } from './content-counts.js';
import { ENEMIES } from './enemies.js';
import { OBJECTIVES } from './objectives.js';
import { COLORS, alpha } from './palette.js';
import { drawScene } from './render-board.js';
import { drawUnit } from './render-figures.js';
import { LAYOUT, drawGlyph, panel, rr, text, wrap } from './render-ui.js';

/** The strip of real counts along the very bottom of every menu screen. */
export function drawMenuStrip(ctx, hint = null) {
  const y = LAYOUT.height - 30;
  ctx.fillStyle = 'rgba(24,20,22,0.88)';
  ctx.fillRect(0, y, LAYOUT.width, 30);
  ctx.fillStyle = alpha(COLORS.gold, 0.6);
  ctx.fillRect(0, y, LAYOUT.width, 1);
  text(ctx, contentStrip(), LAYOUT.width / 2, y + 20, { size: 14, color: COLORS.gold, align: 'center' });
  if (hint) text(ctx, hint, LAYOUT.width / 2, y - 8, { size: 13, color: COLORS.creamDim, align: 'center', weight: '600' });
}

function header(ctx, title, sub) {
  ctx.fillStyle = 'rgba(24,20,22,0.82)';
  ctx.fillRect(0, 0, LAYOUT.width, 56);
  ctx.fillStyle = alpha(COLORS.gold, 0.5);
  ctx.fillRect(0, 56, LAYOUT.width, 1);
  text(ctx, title, 24, 38, { size: 28, color: COLORS.gold });
  if (sub) text(ctx, sub, LAYOUT.width - 24, 36, { size: 15, color: COLORS.cream, align: 'right' });
}

/** A one-line key hint just above the content strip, on its own band. */
function keyHint(ctx, hint) {
  text(ctx, hint, LAYOUT.width / 2, LAYOUT.height - 40, { size: 13, color: COLORS.creamDim, align: 'center', weight: '600' });
}

function weightBar(ctx, classId, x, y) {
  const pips = weightPips(classId);
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < pips ? (pips === 3 ? COLORS.magnet : COLORS.copper) : 'rgba(255,255,255,0.15)';
    rr(ctx, x + i * 12, y - 8, 9, 9, 2);
    ctx.fill();
  }
  text(ctx, weightNote(classId), x + 40, y, { size: 11, color: pips === 3 ? COLORS.magnet : COLORS.creamDim, narrow: true, max: 88 });
}

const crewFigure = (classId, i) => ({ id: `c${i}`, side: 'crew', kind: classId, status: {}, hp: 1, maxHp: 1 });

// ------------------------------------------------------------------ crew select

/**
 * model: {picks: [classId], cursor: 0..10 (10 = BEGIN), time}. Ten cards in two rows; the Foreman
 * is always in (he carries the Lodestone).
 */
export function drawCrewSelect(ctx, model, regions) {
  drawScene(ctx, LAYOUT.width, LAYOUT.height, 'quarry');
  ctx.fillStyle = 'rgba(16,12,12,0.35)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  header(ctx, 'CHOOSE YOUR CREW', `${model.picks.length} / ${CREW_SIZE} picked · the Foreman always goes`);
  const cw = 238;
  const ch = 306;
  const gap = 10;
  const x0 = (LAYOUT.width - (cw * 5 + gap * 4)) / 2;
  ROSTER.forEach((member, i) => {
    const cls = CLASSES[member.classId];
    const x = x0 + (i % 5) * (cw + gap);
    const y = 66 + Math.floor(i / 5) * (ch + 10);
    const picked = model.picks.includes(member.classId);
    const on = model.cursor === i;
    panel(ctx, x, y, cw, ch, { fill: picked ? 'rgba(46,40,30,0.96)' : 'rgba(30,27,30,0.9)', edge: on ? COLORS.white : picked ? COLORS.gold : COLORS.panelEdge, r: 10 });
    if (on || picked) {
      ctx.strokeStyle = on ? COLORS.white : COLORS.gold;
      ctx.lineWidth = 2.5;
      rr(ctx, x, y, cw, ch, 10);
      ctx.stroke();
    }
    // Portrait: the figure, large, on its class colour.
    const g = ctx.createLinearGradient(0, y + 8, 0, y + 128);
    g.addColorStop(0, alpha(cls.cloth, 0.55));
    g.addColorStop(1, 'rgba(20,16,16,0.6)');
    ctx.fillStyle = g;
    rr(ctx, x + 8, y + 8, 92, 122, 6);
    ctx.fill();
    ctx.save();
    rr(ctx, x + 8, y + 8, 92, 122, 6);
    ctx.clip();
    drawUnit(ctx, crewFigure(member.classId, i), x + 54, y + 124, { s: 1.4, face: 1, carrying: member.classId === 'foreman' });
    ctx.restore();
    text(ctx, member.name.toUpperCase(), x + 108, y + 28, { size: 17, color: COLORS.cream });
    text(ctx, cls.name.toUpperCase(), x + 108, y + 46, { size: 13, color: COLORS.gold });
    text(ctx, cls.role, x + 108, y + 63, { size: 12, color: COLORS.creamDim, weight: '600', max: cw - 114 });
    text(ctx, `HP ${cls.hp}  ·  MOVE ${cls.move}`, x + 108, y + 86, { size: 13, color: COLORS.cream });
    weightBar(ctx, member.classId, x + 108, y + 108);
    // Abilities: the card's four or five, then the locked one.
    const list = [...cls.abilities, ...(cls.locked ? [cls.locked] : [])];
    list.forEach((abId, k) => {
      const ab = ABILITIES[abId];
      const ry = y + 140 + k * 26;
      const locked = abId === cls.locked;
      ctx.fillStyle = locked ? 'rgba(255,255,255,0.05)' : 'rgba(255,214,160,0.08)';
      rr(ctx, x + 8, ry, cw - 16, 23, 4);
      ctx.fill();
      drawGlyph(ctx, ab.icon, x + 22, ry + 12, locked ? COLORS.muted : COLORS.gold);
      text(ctx, `${ab.name}`, x + 38, ry + 16, { size: 13, color: locked ? COLORS.muted : COLORS.cream, max: cw - 100 });
      const tag = locked ? 'LOCKED' : ab.dmg && ab.dmg[1] > 0 ? `${ab.dmg[0]}-${ab.dmg[1]}` : ab.kind.toUpperCase();
      text(ctx, tag, x + cw - 14, ry + 16, { size: 11, color: locked ? COLORS.muted : COLORS.creamDim, align: 'right', narrow: true });
    });
    const by = y + ch - 24;
    text(ctx, picked ? (member.classId === 'foreman' ? 'ALWAYS IN THE CREW' : 'IN THE CREW') : 'CLICK OR ENTER TO PICK', x + cw / 2, by + 14, { size: 12, color: picked ? COLORS.gold : COLORS.muted, align: 'center' });
    regions.push({ x, y, w: cw, h: ch, action: { type: 'pick', index: i } });
  });
  // Begin button.
  const ready = model.picks.length === CREW_SIZE;
  const bw = 300;
  const bx = (LAYOUT.width - bw) / 2;
  const by = 66 + ch * 2 + 18;
  const on = model.cursor === ROSTER.length;
  panel(ctx, bx, by, bw, 44, { fill: ready ? (on ? 'rgba(130,84,30,0.98)' : 'rgba(96,62,24,0.95)') : 'rgba(50,44,46,0.9)', edge: on ? COLORS.white : COLORS.gold, r: 8 });
  text(ctx, ready ? 'BEGIN THE CAMPAIGN' : `PICK ${CREW_SIZE - model.picks.length} MORE`, bx + bw / 2, by + 29, { size: 18, color: ready ? '#fff4dc' : COLORS.creamDim, align: 'center' });
  regions.push({ x: bx, y: by, w: bw, h: 44, action: { type: 'begin' } });
  drawMenuStrip(ctx);
  text(ctx, 'Arrows move · Enter or click picks · Esc back', bx + bw + 20, by + 28, { size: 13, color: COLORS.creamDim, weight: '600' });
}

// ------------------------------------------------------------------ route map and camp

const REGION_TINT = ['#c98c4f', '#3f8f9a', '#b8503a', '#6f88b0'];

/** Where node `i` sits on the route map: four region columns, six battles zig-zagging down each. */
export function routeNode(i) {
  const col = Math.floor(i / 6);
  const k = i % 6;
  return { x: 40 + col * 186 + 46 + (k % 2) * 72, y: 140 + k * 106 };
}

function drawNode(ctx, i, campaign, selected, time) {
  const p = routeNode(i);
  const b = BATTLES[i];
  const won = campaign.won.includes(i);
  const open = battleOpen(campaign, i);
  const r = b.boss ? 22 : 17;
  if (selected) {
    ctx.strokeStyle = alpha(COLORS.white, 0.6 + 0.3 * Math.sin(time * 4));
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = won ? COLORS.gold : open ? REGION_TINT[b.region] : '#4a4448';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = won ? '#fff4dc' : open ? COLORS.cream : '#6a6266';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, `${i + 1}`, p.x, p.y + 6, { size: b.boss ? 17 : 15, color: won ? '#2a1a0a' : open ? '#fff' : '#9a9094', align: 'center' });
  if (b.boss) {
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(p.x - 10, p.y - r - 2);
    ctx.lineTo(p.x - 10, p.y - r - 12);
    ctx.lineTo(p.x - 4, p.y - r - 6);
    ctx.lineTo(p.x, p.y - r - 14);
    ctx.lineTo(p.x + 4, p.y - r - 6);
    ctx.lineTo(p.x + 10, p.y - r - 12);
    ctx.lineTo(p.x + 10, p.y - r - 2);
    ctx.closePath();
    ctx.fill();
  }
  const label = battleName(i).toUpperCase();
  const lx = i % 2 ? p.x - r - 6 : p.x + r + 6;
  text(ctx, label, lx, p.y - 2, { size: 11, color: open ? COLORS.cream : COLORS.muted, align: i % 2 ? 'right' : 'left', narrow: true, max: 98 });
  text(ctx, OBJECTIVES[b.objective.type].short, lx, p.y + 12, { size: 10, color: open ? COLORS.gold : COLORS.muted, align: i % 2 ? 'right' : 'left', narrow: true });
}

/**
 * model: {campaign, selected (battle index), focus (0 FIGHT, then crew x upgrade buttons, last
 * BACK), difficulty, time}.
 */
export function drawRoute(ctx, model, regions) {
  const { campaign } = model;
  drawScene(ctx, LAYOUT.width, LAYOUT.height, 'ridge');
  ctx.fillStyle = 'rgba(16,12,12,0.3)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  header(ctx, campaign.skirmish ? 'SKIRMISH · ANY BATTLE' : 'CAMPAIGN ROUTE', `SCRAP ${campaign.scrap} · ${campaign.won.length}/${BATTLE_COUNT} WON · ${DIFFICULTIES[model.difficulty].name.toUpperCase()}`);
  // Region columns.
  REGIONS.forEach((reg, c) => {
    const x = 40 + c * 186;
    panel(ctx, x, 68, 178, 668, { fill: 'rgba(26,22,26,0.82)', edge: alpha(REGION_TINT[c], 0.8), r: 10 });
    ctx.fillStyle = alpha(REGION_TINT[c], 0.35);
    rr(ctx, x, 68, 178, 34, 10);
    ctx.fill();
    text(ctx, reg.name.toUpperCase(), x + 89, 91, { size: 14, color: COLORS.cream, align: 'center' });
  });
  // The road between nodes, region by region, and an arrow on to the next region.
  ctx.strokeStyle = alpha(COLORS.cream, 0.45);
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  for (let i = 0; i < BATTLE_COUNT; i += 1) {
    const p = routeNode(i);
    if (i % 6 === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  for (let c = 0; c < REGIONS.length - 1; c += 1) {
    const ax = 40 + c * 186 + 178;
    ctx.fillStyle = COLORS.gold;
    ctx.beginPath();
    ctx.moveTo(ax - 2, 76);
    ctx.lineTo(ax + 10, 85);
    ctx.lineTo(ax - 2, 94);
    ctx.closePath();
    ctx.fill();
  }
  for (let i = 0; i < BATTLE_COUNT; i += 1) {
    drawNode(ctx, i, campaign, i === model.selected, model.time);
    const p = routeNode(i);
    regions.push({ x: p.x - 24, y: p.y - 24, w: 48, h: 48, action: { type: 'node', index: i } });
  }
  drawBattleCard(ctx, model, regions);
  drawCamp(ctx, model, regions);
  drawMenuStrip(ctx);
  keyHint(ctx, 'Left / Right pick a battle · Up / Down choose a button · Enter · Esc title');
}

function drawBattleCard(ctx, model, regions) {
  const i = model.selected;
  const b = BATTLES[i];
  const x = 794;
  const y = 68;
  const w = 470;
  panel(ctx, x, y, w, 246, { fill: 'rgba(30,26,30,0.94)', r: 10 });
  text(ctx, `BATTLE ${i + 1} OF ${BATTLE_COUNT} · ${REGIONS[b.region].name.toUpperCase()}`, x + 16, y + 24, { size: 12, color: COLORS.creamDim });
  text(ctx, battleName(i).toUpperCase(), x + 16, y + 52, { size: 24, color: b.boss ? COLORS.gold : COLORS.cream });
  text(ctx, `${OBJECTIVES[b.objective.type].name.toUpperCase()} · ${b.objective.text}`, x + 16, y + 76, { size: 14, color: COLORS.gold, max: w - 32 });
  const blurb = wrap(ctx, OBJECTIVES[b.objective.type].blurb, w - 32, 'bold 13px Bahnschrift');
  blurb.slice(0, 2).forEach((l, k) => text(ctx, l, x + 16, y + 98 + k * 17, { size: 13, color: COLORS.creamDim, weight: '600' }));
  // The Ironbound waiting there.
  const kinds = [...new Set(b.roster)];
  kinds.slice(0, 6).forEach((kind, k) => {
    const fx = x + 16 + k * 74;
    const fy = y + 140;
    ctx.fillStyle = 'rgba(80,36,30,0.55)';
    rr(ctx, fx, fy, 68, 74, 6);
    ctx.fill();
    ctx.save();
    rr(ctx, fx, fy, 68, 74, 6);
    ctx.clip();
    const def = ENEMIES[kind];
    drawUnit(ctx, { id: `f${k}`, side: 'foe', kind, boss: !!def.boss, status: {}, hp: 1, maxHp: 1 }, fx + 34, fy + 70, { s: def.boss ? 0.62 : 0.78, face: -1 });
    ctx.restore();
    const n = b.roster.filter((r) => r === kind).length;
    text(ctx, `${n > 1 ? `${n}x ` : ''}${def.name}`, fx + 34, fy + 88, { size: 10, color: def.boss ? COLORS.gold : COLORS.cream, align: 'center', narrow: true, max: 72 });
  });
  const open = battleOpen(model.campaign, i);
  const on = model.focus === 0;
  const bx = x + w - 156;
  const by = y + 12;
  panel(ctx, bx, by, 140, 40, { fill: open ? (on ? 'rgba(140,90,30,0.98)' : 'rgba(96,62,24,0.95)') : 'rgba(50,44,46,0.9)', edge: on ? COLORS.white : COLORS.gold });
  text(ctx, open ? 'FIGHT' : 'LOCKED', bx + 70, by + 27, { size: 18, color: open ? '#fff4dc' : COLORS.muted, align: 'center' });
  regions.push({ x: bx, y: by, w: 140, h: 40, action: { type: 'fight' } });
}

/** Focus index of crew member `m`'s upgrade `u` on the route screen. */
export function upgradeFocus(m, u) {
  return 1 + m * UPGRADE_IDS.length + u;
}

function drawCamp(ctx, model, regions) {
  const { campaign } = model;
  const x = 794;
  const y = 324;
  const w = 470;
  panel(ctx, x, y, w, 412, { fill: 'rgba(30,26,30,0.94)', r: 10 });
  text(ctx, 'CAMP · SPEND SCRAP', x + 16, y + 24, { size: 15, color: COLORS.gold });
  text(ctx, `${campaign.scrap} scrap`, x + w - 16, y + 24, { size: 15, color: COLORS.cream, align: 'right' });
  campaign.crew.forEach((m, mi) => {
    const ry = y + 36 + mi * 74;
    const cls = CLASSES[m.classId];
    ctx.fillStyle = 'rgba(255,214,160,0.06)';
    rr(ctx, x + 8, ry, w - 16, 68, 6);
    ctx.fill();
    ctx.save();
    rr(ctx, x + 12, ry + 4, 48, 60, 5);
    ctx.clip();
    ctx.fillStyle = alpha(cls.cloth, 0.45);
    ctx.fillRect(x + 12, ry + 4, 48, 60);
    drawUnit(ctx, crewFigure(m.classId, mi), x + 36, ry + 66, { s: 0.72, face: 1, carrying: m.classId === 'foreman' });
    ctx.restore();
    const bonus = crewBonus(m);
    text(ctx, `${m.name.toUpperCase()} · ${cls.name}`, x + 68, ry + 20, { size: 14, color: COLORS.cream, max: 190 });
    text(ctx, `HP ${cls.hp + bonus.hp} · MOVE ${cls.move + bonus.move} · DMG +${bonus.dmg}${bonus.extra.length ? ` · ${ABILITIES[bonus.extra[0]].name}` : ''}`, x + 68, ry + 38, { size: 12, color: COLORS.creamDim, weight: '600', max: 200 });
    UPGRADE_IDS.forEach((upId, ui) => {
      const up = UPGRADES[upId];
      const bw = 96;
      const col = ui % 2;
      const row = Math.floor(ui / 2);
      const ux = x + w - 2 * (bw + 6) - 6 + col * (bw + 6);
      const uy = ry + 6 + row * 30;
      const why = upgradeBlocker(campaign, mi, upId);
      const on = model.focus === upgradeFocus(mi, ui);
      const label = upId === 'unlock' ? 'UNLOCK' : up.name;
      panel(ctx, ux, uy, bw, 26, { fill: why ? 'rgba(46,42,44,0.9)' : on ? 'rgba(140,90,30,0.98)' : 'rgba(80,54,26,0.95)', edge: on ? COLORS.white : why ? COLORS.panelLine : COLORS.gold, r: 5 });
      const owned = m.bought[upId] ?? 0;
      text(ctx, why === 'maxed' ? `${label} ✓` : `${label} ${up.cost}`, ux + bw / 2, uy + 18, { size: 11, color: why ? COLORS.muted : '#fff4dc', align: 'center', narrow: true });
      if (owned && why !== 'maxed') text(ctx, `x${owned}`, ux + bw - 4, uy + 9, { size: 8, color: COLORS.gold, align: 'right' });
      regions.push({ x: ux, y: uy, w: bw, h: 26, action: { type: 'upgrade', member: mi, up: upId } });
    });
  });
}
