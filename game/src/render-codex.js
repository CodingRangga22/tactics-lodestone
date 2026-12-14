// How to Play in three pictures (real boards played by the real rules) and the Codex of classes, abilities, Ironbound, terrain, statuses and objectives.
import { ABILITIES, ABILITY_IDS } from './ability-data.js';
import { cloneState, createBattle } from './battle-state.js';
import { TERRAIN, TERRAIN_KINDS } from './board-terrain.js';
import { CLASSES, CLASS_IDS, weightNote } from './classes.js';
import { ENEMIES, ENEMY_IDS } from './enemies.js';
import { RULE_SENTENCE } from './magnet-field.js';
import { OBJECTIVES, OBJECTIVE_IDS } from './objectives.js';
import { COLORS, TERRAIN_TOP, alpha } from './palette.js';
import { drawBoard, drawFieldArcs, drawScene } from './render-board.js';
import { drawUnit } from './render-figures.js';
import { drawMenuStrip } from './render-menus.js';
import { LAYOUT, drawGlyph, panel, rr, text, wrap } from './render-ui.js';
import { createProjection } from './iso-projection.js';
import { resolvePull } from './slide-resolver.js';
import { STATUSES, STATUS_IDS } from './statuses.js';
import { drawEndChip, drawSlideArrows, endChipSize } from './ui-overlays.js';

// ------------------------------------------------------------------ how to play

/** The little board the three pictures share: a planted Lodestone, a pit, two Ironbound. */
function lessonBoard() {
  const plan = {
    id: 'lesson', name: 'Lesson', region: 'Sunstep Quarry', index: 0, of: 1,
    objective: { type: 'rout', text: 'Lesson', maxRounds: 9 },
    rows: ['..,...', '..o...', '...,..', '.,....'],
    heights: ['111111', '111111', '111111', '111111'],
    crewSpawns: [{ x: 0, y: 2 }],
    foes: [{ kind: 'rivet_hound', x: 4, y: 1 }, { kind: 'ironbound_knight', x: 5, y: 0 }],
    pylons: [],
  };
  const st = createBattle(plan, [{ classId: 'foreman', name: 'Odile', bonus: {} }], 1);
  return st;
}

function drawLessonBoard(ctx, st, region, time, extra) {
  const proj = createProjection(st.w, st.h, 1, region, { headroom: 40, maxTile: 96 });
  const heightAt = (x, y) => st.tiles[y * st.w + x].h;
  drawBoard(ctx, st, proj, {
    onTile(x, y) {
      for (const u of st.units) {
        if (u.ko || u.x !== x || u.y !== y) continue;
        const c = proj.center(x, y, heightAt(x, y));
        drawUnit(ctx, u, c.sx, c.sy, { s: proj.tw / 60, face: u.side === 'crew' ? 1 : -1, carrying: st.lodestone?.carrier === u.id });
      }
    },
  }, time);
  drawFieldArcs(ctx, proj, st, time);
  if (extra) extra(proj, heightAt);
}

const LESSONS = [
  { title: '1 · MOVE THE MAGNET', lines: ['Your Foreman carries the Lodestone.', 'Plant it, lift it, flip it: wherever', 'it stands, iron is drawn to it.'] },
  { title: '2 · END OF ROUND: THE PULL', lines: ['Every round ends with the pull: iron', 'slides toward the magnet, 3 tiles if', 'close, 1 if far. The arrows say where.'] },
  { title: '3 · THEY WALK INTO THE PIT', lines: ['A slide that crosses a pit, deep water', 'or a forge ends the Ironbound there.', 'Plan the pull; let the board do the rest.'] },
];

/** How to Play: three pictures, each a real board in a real state of the rules. */
export function drawHowTo(ctx, model, regions) {
  drawScene(ctx, LAYOUT.width, LAYOUT.height, 'quarry');
  ctx.fillStyle = 'rgba(16,12,12,0.35)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  ctx.fillStyle = 'rgba(24,20,22,0.82)';
  ctx.fillRect(0, 0, LAYOUT.width, 56);
  text(ctx, 'HOW TO PLAY · IN THREE PICTURES', 24, 38, { size: 28, color: COLORS.gold });
  text(ctx, RULE_SENTENCE, 24, 84, { size: 17, color: COLORS.cream });

  const carried = lessonBoard();
  const planted = cloneState(carried);
  planted.lodestone.carrier = null;
  planted.lodestone.x = 0;
  planted.lodestone.y = 1;
  planted.lodestone.active = true;
  const after = cloneState(planted);
  const events = resolvePull(after);

  const w = 400;
  const h = 520;
  LESSONS.forEach((lesson, i) => {
    const x = 20 + i * (w + 20);
    const y = 104;
    panel(ctx, x, y, w, h, { fill: 'rgba(30,26,30,0.9)', r: 12 });
    text(ctx, lesson.title, x + 18, y + 34, { size: 20, color: COLORS.gold });
    const region = { x: x + 6, y: y + 44, w: w - 12, h: 340 };
    ctx.save();
    rr(ctx, x + 2, y + 44, w - 4, 340, 8);
    ctx.clip();
    if (i === 0) drawLessonBoard(ctx, planted, region, model.time);
    if (i === 1) drawLessonBoard(ctx, planted, region, model.time, (proj, hAt) => drawSlideArrows(ctx, proj, events, hAt, model.time));
    if (i === 2) {
      drawLessonBoard(ctx, after, region, model.time, (proj, hAt) => {
        for (const ev of events) {
          const unit = planted.units.find((u) => u.id === ev.unit);
          const last = ev.path[ev.path.length - 1] ?? ev.from;
          const c = proj.center(last.x, last.y, hAt(last.x, last.y));
          const lethal = ['pit', 'sink', 'forge', 'ko'].includes(ev.end);
          const label = lethal ? `${unit.name.toUpperCase()} KO · PIT` : `${unit.name.toUpperCase()} PULLED ${ev.path.length}`;
          const size = endChipSize(ctx, label);
          drawEndChip(ctx, { x: c.sx - size.w / 2, y: c.sy - 58, ...size }, label, lethal, (ix, iy) => drawUnit(ctx, { ...unit, ko: false }, ix, iy, { s: 0.24, face: 1 }));
        }
      });
    }
    ctx.restore();
    lesson.lines.forEach((l, k) => text(ctx, l, x + 22, y + 420 + k * 26, { size: 17, color: COLORS.cream, weight: '600' }));
  });
  const bx = LAYOUT.width / 2 - 120;
  panel(ctx, bx, 646, 240, 42, { fill: 'rgba(110,70,26,0.95)', edge: COLORS.gold });
  text(ctx, 'BACK', bx + 120, 674, { size: 18, color: '#fff4dc', align: 'center' });
  regions.push({ x: bx, y: 646, w: 240, h: 42, action: { type: 'back' } });
  drawMenuStrip(ctx, 'Enter or Esc to go back');
}

// ------------------------------------------------------------------ codex

export const CODEX_TABS = [
  { id: 'classes', name: 'CLASSES', ids: CLASS_IDS },
  { id: 'abilities', name: 'ABILITIES', ids: ABILITY_IDS },
  { id: 'ironbound', name: 'IRONBOUND', ids: ENEMY_IDS },
  { id: 'terrain', name: 'TERRAIN', ids: TERRAIN_KINDS },
  { id: 'statuses', name: 'STATUSES', ids: STATUS_IDS },
  { id: 'objectives', name: 'OBJECTIVES', ids: OBJECTIVE_IDS },
];

function entryName(tab, id) {
  if (tab === 'classes') return CLASSES[id].name;
  if (tab === 'abilities') return ABILITIES[id].name;
  if (tab === 'ironbound') return ENEMIES[id].name;
  if (tab === 'terrain') return TERRAIN[id].name;
  if (tab === 'statuses') return STATUSES[id].name;
  return OBJECTIVES[id].name;
}

function owner(abId) {
  for (const id of CLASS_IDS) {
    const cls = CLASSES[id];
    if (cls.abilities.includes(abId)) return cls.name;
    if (cls.locked === abId) return `${cls.name} (unlock)`;
  }
  return '';
}

function detailLines(tab, id) {
  if (tab === 'classes') {
    const c = CLASSES[id];
    return [`${c.role} · HP ${c.hp} · MOVE ${c.move}`, weightNote(id), c.blurb, `Abilities: ${c.abilities.map((a) => ABILITIES[a].name).join(', ')}`, c.locked ? `Unlock at camp: ${ABILITIES[c.locked].name}` : 'No locked ability: the card is full.'];
  }
  if (tab === 'abilities') {
    const a = ABILITIES[id];
    const bits = [`Range ${a.range[0]}-${a.range[1]}${a.line ? ' in a line' : ''}`];
    if (a.dmg && a.dmg[1] > 0) bits.push(`Damage ${a.dmg[0]}-${a.dmg[1]}`);
    if (a.hit) bits.push(`${a.hit}% to hit`);
    return [owner(id), bits.join(' · '), a.desc];
  }
  if (tab === 'ironbound') {
    const e = ENEMIES[id];
    const tags = [e.boss ? 'BOSS' : null, e.iron ? 'IRON · PULLED' : 'COPPER · NOT PULLED', e.heavy ? 'HEAVY' : null, e.flying ? 'HOVERS' : null, e.armor ? `ARMOUR ${e.armor}` : null].filter(Boolean);
    const eff = e.attack.effect ? ` + ${e.attack.effect.toUpperCase()}` : '';
    return [`HP ${e.hp} · MOVE ${e.move} · ${tags.join(' · ')}`, `${e.attack.name}: ${e.attack.dmg} damage, range ${e.attack.range[0]}-${e.attack.range[1]}${eff} · always lands`, e.counter ? `Strikes back ${e.counter} when hit in melee` : 'No counter', e.blurb];
  }
  if (tab === 'terrain') {
    const t = TERRAIN[id];
    return [t.walk ? `Walkable · costs ${t.cost} move` : 'Not walkable', `On a slide: ${t.legend}`];
  }
  if (tab === 'statuses') return [STATUSES[id].desc];
  return [OBJECTIVES[id].blurb];
}

function drawDetailPicture(ctx, tab, id, x, y) {
  if (tab === 'classes') {
    drawUnit(ctx, { id: 'c0', side: 'crew', kind: id, status: {}, hp: 1, maxHp: 1 }, x, y, { s: 2.4, face: 1, carrying: id === 'foreman' });
  } else if (tab === 'ironbound') {
    const e = ENEMIES[id];
    drawUnit(ctx, { id: 'f0', side: 'foe', kind: id, boss: !!e.boss, status: {}, hp: 1, maxHp: 1 }, x, y, { s: e.boss ? 1.6 : 2.2, face: -1 });
  } else if (tab === 'abilities') {
    ctx.save();
    ctx.translate(x, y - 90);
    ctx.scale(4, 4);
    ctx.translate(-x, -(y - 90));
    drawGlyph(ctx, ABILITIES[id].icon, x, y - 90, COLORS.gold);
    ctx.restore();
  } else if (tab === 'terrain') {
    const top = TERRAIN_TOP[id] ?? '#cfa36a';
    ctx.fillStyle = top;
    ctx.beginPath();
    ctx.moveTo(x, y - 150);
    ctx.lineTo(x + 110, y - 95);
    ctx.lineTo(x, y - 40);
    ctx.lineTo(x - 110, y - 95);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8b5a33';
    ctx.beginPath();
    ctx.moveTo(x - 110, y - 95);
    ctx.lineTo(x, y - 40);
    ctx.lineTo(x, y);
    ctx.lineTo(x - 110, y - 55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6a4226';
    ctx.beginPath();
    ctx.moveTo(x + 110, y - 95);
    ctx.lineTo(x, y - 40);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 110, y - 55);
    ctx.closePath();
    ctx.fill();
  } else if (tab === 'statuses') {
    const s = STATUSES[id];
    ctx.fillStyle = s.color;
    rr(ctx, x - 50, y - 150, 100, 100, 18);
    ctx.fill();
    text(ctx, s.glyph, x, y - 78, { size: 64, color: '#1c1714', align: 'center' });
  } else {
    text(ctx, OBJECTIVES[id].short, x, y - 90, { size: 40, color: COLORS.gold, align: 'center' });
  }
}

/** model: {tab (index), entry (index), time}. Tabs across the top, a list on the left, the entry on the right. */
export function drawCodex(ctx, model, regions) {
  drawScene(ctx, LAYOUT.width, LAYOUT.height, 'docks');
  ctx.fillStyle = 'rgba(16,12,12,0.45)';
  ctx.fillRect(0, 0, LAYOUT.width, LAYOUT.height);
  ctx.fillStyle = 'rgba(24,20,22,0.85)';
  ctx.fillRect(0, 0, LAYOUT.width, 56);
  text(ctx, 'CODEX', 24, 38, { size: 28, color: COLORS.gold });
  CODEX_TABS.forEach((tab, i) => {
    const tx = 150 + i * 182;
    const on = i === model.tab;
    panel(ctx, tx, 10, 174, 36, { fill: on ? 'rgba(110,70,26,0.95)' : 'rgba(40,36,40,0.9)', edge: on ? COLORS.gold : COLORS.panelEdge });
    text(ctx, `${tab.name} · ${tab.ids.length}`, tx + 87, 34, { size: 14, color: on ? '#fff4dc' : COLORS.cream, align: 'center' });
    regions.push({ x: tx, y: 10, w: 174, h: 36, action: { type: 'codexTab', index: i } });
  });
  const tab = CODEX_TABS[model.tab];
  const ids = tab.ids;
  // Entry list in columns of 17.
  const per = 17;
  const cols = Math.ceil(ids.length / per);
  const colW = cols > 2 ? 190 : 260;
  ids.forEach((id, i) => {
    const lx = 20 + Math.floor(i / per) * (colW + 6);
    const ly = 70 + (i % per) * 38;
    const on = i === model.entry;
    panel(ctx, lx, ly, colW, 34, { fill: on ? 'rgba(110,70,26,0.95)' : 'rgba(30,26,30,0.86)', edge: on ? COLORS.gold : COLORS.panelLine, r: 6 });
    const boss = tab.id === 'ironbound' && ENEMIES[id].boss;
    text(ctx, entryName(tab.id, id), lx + 12, ly + 22, { size: 14, color: boss ? COLORS.gold : COLORS.cream, max: colW - 20 });
    regions.push({ x: lx, y: ly, w: colW, h: 34, action: { type: 'codexEntry', index: i } });
  });
  // Detail.
  const id = ids[Math.min(model.entry, ids.length - 1)];
  const dx = 20 + cols * (colW + 6) + 10;
  const dw = LAYOUT.width - dx - 20;
  panel(ctx, dx, 70, dw, 646, { fill: 'rgba(30,26,30,0.94)', r: 12 });
  const g = ctx.createRadialGradient(dx + dw / 2, 300, 10, dx + dw / 2, 300, 220);
  g.addColorStop(0, alpha(COLORS.gold, 0.18));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(dx, 90, dw, 340);
  drawDetailPicture(ctx, tab.id, id, dx + dw / 2, 400);
  text(ctx, entryName(tab.id, id).toUpperCase(), dx + 24, 466, { size: 26, color: COLORS.gold, max: dw - 48 });
  let ly = 496;
  for (const line of detailLines(tab.id, id)) {
    for (const l of wrap(ctx, line, dw - 48, 'bold 15px Bahnschrift')) {
      text(ctx, l, dx + 24, ly, { size: 15, color: COLORS.cream, weight: '600' });
      ly += 22;
    }
    ly += 6;
  }
  drawMenuStrip(ctx, 'Left / Right tab · Up / Down entry · Esc back');
}
