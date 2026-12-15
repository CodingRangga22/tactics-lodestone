// The battle HUD: rule banner, turn-order bar, rule gauge, objective, legend, right panel (unit, forecast, intents, log), ability bar.
import { CLASSES, weightPips } from './classes.js';
import { COLORS, FONT, FONT_NARROW, alpha } from './palette.js';
import { drawHorseshoe } from './render-board.js';
import { drawUnit } from './render-figures.js';
import { RULE_SENTENCE } from './magnet-field.js';
import { contentStrip } from './content-counts.js';
import { OBJECTIVES, objectiveProgress } from './objectives.js';
import { listStatuses } from './statuses.js';

export const LAYOUT = {
  width: 1280,
  height: 800,
  top: { x: 0, y: 0, w: 1280, h: 34 },
  turn: { x: 8, y: 40, w: 912, h: 46 },
  board: { x: 0, y: 88, w: 920, h: 614 },
  panel: { x: 928, y: 40, w: 344, h: 752 },
  bar: { x: 8, y: 706, w: 912, h: 64 },
  hints: { x: 8, y: 776, w: 912, h: 20 },
};

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, opts = {}) {
  ctx.fillStyle = opts.fill ?? COLORS.panel;
  rr(ctx, x, y, w, h, opts.r ?? 8);
  ctx.fill();
  ctx.strokeStyle = opts.edge ?? COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function text(ctx, str, x, y, opts = {}) {
  ctx.font = `${opts.weight ?? 'bold'} ${opts.size ?? 13}px ${opts.narrow ? FONT_NARROW : FONT}`;
  ctx.fillStyle = opts.color ?? COLORS.cream;
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = opts.base ?? 'alphabetic';
  if (opts.max) {
    let s = str;
    while (s.length > 3 && ctx.measureText(s).width > opts.max) s = s.slice(0, -2);
    if (s !== str) s = `${s.slice(0, -1)}…`;
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }
  ctx.fillText(str, x, y);
  return ctx.measureText(str).width;
}

/** Word-wrap `str` into lines no wider than `w`; returns the lines. */
export function wrap(ctx, str, w, font) {
  ctx.font = font;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w && line) {
      lines.push(line);
      line = word;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** A small portrait: the unit's own figure in a framed box. */
export function portrait(ctx, unit, x, y, w, h, opts = {}) {
  ctx.save();
  const crew = unit.side === 'crew';
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, crew ? '#2c4f4b' : '#4f2c28');
  g.addColorStop(1, crew ? '#183230' : '#2a1614');
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.clip();
  const s = opts.scale ?? h / 90;
  drawUnit(ctx, unit, x + w / 2, y + h - 4, { s, face: crew ? 1 : -1, carrying: opts.carrying });
  ctx.restore();
  ctx.strokeStyle = opts.edge ?? (crew ? COLORS.crew : COLORS.foe);
  ctx.lineWidth = opts.edgeWidth ?? 1.5;
  rr(ctx, x, y, w, h, 5);
  ctx.stroke();
}

// ------------------------------------------------------------------ top strip

export function drawTopBar(ctx, state, sub) {
  const L = LAYOUT.top;
  const g = ctx.createLinearGradient(0, 0, 0, L.h);
  g.addColorStop(0, 'rgba(24,20,22,0.96)');
  g.addColorStop(1, 'rgba(36,28,26,0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(L.x, L.y, L.w, L.h);
  ctx.fillStyle = alpha(COLORS.gold, 0.5);
  ctx.fillRect(0, L.h - 1, L.w, 1);
  drawHorseshoe(ctx, 22, 28, 22, false);
  const titleW = text(ctx, 'LODESTONE', 40, 24, { size: 20, color: COLORS.gold });
  text(ctx, RULE_SENTENCE, 40 + titleW + 16, 22, { size: 15, color: COLORS.cream, weight: '600', max: 900 - titleW });
  if (sub) text(ctx, sub, L.w - 12, 22, { size: 14, color: COLORS.creamDim, align: 'right', narrow: true });
}

// ------------------------------------------------------------------ turn order

export function drawTurnOrder(ctx, entries, state, regions) {
  const L = LAYOUT.turn;
  panel(ctx, L.x, L.y, L.w, L.h);
  const roundW = text(ctx, `ROUND ${state.round}`, L.x + 12, L.y + 20, { size: 16, color: COLORS.gold });
  text(ctx, `OF ${state.objective.maxRounds}`, L.x + 12, L.y + 38, { size: 12, color: COLORS.muted });
  let x = L.x + Math.max(78, roundW + 24);
  const phaseLabel = { crew: 'CREW', pull: 'THE PULL', foe: 'IRONBOUND', won: 'VICTORY', lost: 'DEFEAT' }[state.phase];
  text(ctx, 'TURN ORDER', x, L.y + 14, { size: 11, color: COLORS.muted });
  text(ctx, `NOW: ${phaseLabel}`, L.x + L.w - 10, L.y + 14, { size: 12, color: COLORS.gold, align: 'right' });
  const chipW = 34;
  for (const e of entries) {
    if (e.kind === 'pull') {
      const active = state.phase === 'pull';
      ctx.fillStyle = active ? alpha(COLORS.magnet, 0.45) : alpha(COLORS.magnet, 0.18);
      rr(ctx, x, L.y + 18, 58, 24, 5);
      ctx.fill();
      ctx.strokeStyle = COLORS.magnet;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      drawHorseshoe(ctx, x + 12, L.y + 37, 13, false);
      text(ctx, 'PULL', x + 22, L.y + 36, { size: 13, color: '#d9f6ff' });
      x += 64;
      continue;
    }
    const u = e.unit;
    const done = e.done;
    ctx.globalAlpha = done ? 0.42 : 1;
    portrait(ctx, u, x, L.y + 17, chipW - 4, 26, { scale: 0.34, edgeWidth: 1.2 });
    ctx.globalAlpha = 1;
    if (done) {
      ctx.strokeStyle = COLORS.creamDim;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, L.y + 31);
      ctx.lineTo(x + 13, L.y + 36);
      ctx.lineTo(x + 22, L.y + 24);
      ctx.stroke();
    }
    if (regions) regions.push({ x, y: L.y + 17, w: chipW - 4, h: 26, action: { type: 'select', unitId: u.id } });
    x += chipW;
    if (x > L.x + L.w - 40) break;
  }
}

// ------------------------------------------------------------------ rule gauge, objective, legend

export function drawGauge(ctx, field, x, y) {
  const w = 318;
  const h = 62;
  panel(ctx, x, y, w, h, { edge: alpha(COLORS.magnet, 0.6) });
  const repel = field.repel;
  const color = repel ? COLORS.repel : COLORS.magnet;
  // Dial: three bands, lit up to the strongest slide coming.
  const cx = x + 32;
  const cy = y + 38;
  for (let i = 0; i < 3; i += 1) {
    ctx.strokeStyle = i < field.max ? color : 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, 10 + i * 7, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  drawHorseshoe(ctx, cx, cy + 6, 16, repel);
  const name = field.lead ? field.lead.name : 'NO LIVE MAGNET';
  const mode = field.lead ? (field.lead.polarity < 0 ? 'REPELS' : 'PULLS') : 'OFF';
  text(ctx, `FIELD: ${name} · ${mode}`, x + 66, y + 22, { size: 14, color, max: w - 74 });
  const line = field.movers
    ? `END OF ROUND: ${field.movers} IRON ${repel ? 'PUSHED' : 'PULL'} ${field.min === field.max ? field.min : `${field.min}-${field.max}`}`
    : 'END OF ROUND: NO IRON MOVES';
  text(ctx, line, x + 66, y + 46, { size: 17, color: COLORS.cream, max: w - 74 });
  if (field.magnets.length > 1) text(ctx, `${field.magnets.length} MAGNETS LIVE`, x + w - 8, y + 59, { size: 11, color: COLORS.muted, align: 'right' });
}

export function drawObjective(ctx, state, foesLeft, x, y) {
  const w = 236;
  const h = 46;
  panel(ctx, x, y, w, h);
  const kind = OBJECTIVES[state.objective.type]?.short ?? 'ROUT';
  text(ctx, `OBJECTIVE · ${kind}`, x + 10, y + 18, { size: 12, color: COLORS.gold });
  text(ctx, objectiveProgress(state), x + 10, y + 38, { size: 15, color: COLORS.cream, max: w - 20 });
}

export function drawLegend(ctx, items, x, y) {
  const rowH = 17;
  const h = 18 + items.length * rowH;
  panel(ctx, x, y - h, 196, h, { fill: 'rgba(33,30,34,0.82)' });
  text(ctx, 'TERRAIN', x + 8, y - h + 13, { size: 10, color: COLORS.muted });
  items.forEach((it, i) => {
    const yy = y - h + 18 + i * rowH;
    ctx.fillStyle = it.color;
    rr(ctx, x + 8, yy + 3, 12, 11, 2);
    ctx.fill();
    text(ctx, it.name, x + 26, yy + 13, { size: 11, color: COLORS.cream, narrow: true });
    text(ctx, it.legend, x + 188, yy + 13, { size: 10, color: COLORS.creamDim, align: 'right', narrow: true, weight: '600' });
  });
}

// ------------------------------------------------------------------ right panel

function header(ctx, label, x, y, w, right) {
  const labelW = text(ctx, label, x, y, { size: 13, color: COLORS.gold });
  if (right) text(ctx, right, x + w, y, { size: 12, color: COLORS.creamDim, align: 'right', max: w - labelW - 12, narrow: true });
  ctx.fillStyle = COLORS.panelLine;
  ctx.fillRect(x, y + 5, w, 1);
}

function drawUnitCard(ctx, model, x, y, w) {
  const u = model.cardUnit;
  const h = 112;
  panel(ctx, x, y, w, h);
  if (!u) {
    const note = model.busyNote ?? 'Click a crew member (or press Enter on one)';
    text(ctx, model.busyNote ? 'PLEASE WAIT' : 'NO ONE SELECTED', x + 12, y + 36, { size: 13, color: COLORS.muted });
    wrap(ctx, note, w - 24, `600 15px ${FONT}`).slice(0, 3).forEach((l, i) => text(ctx, l, x + 12, y + 62 + i * 20, { size: 15, color: COLORS.creamDim, weight: '600' }));
    return h;
  }
  portrait(ctx, u, x + 8, y + 8, 64, 96, { scale: 0.95, carrying: model.state.lodestone?.carrier === u.id });
  const crew = u.side === 'crew';
  text(ctx, u.name.toUpperCase(), x + 82, y + 28, { size: 22, color: crew ? '#c9fff3' : '#ffd8cc', max: w - 92 });
  const sub = crew ? `${CLASSES[u.kind].name.toUpperCase()} · ${CLASSES[u.kind].role}` : u.title.toUpperCase();
  text(ctx, sub, x + 82, y + 47, { size: 13, color: COLORS.creamDim, narrow: true, max: w - 92 });
  // HP bar
  const bw = w - 148;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, x + 82, y + 56, bw, 13, 3);
  ctx.fill();
  ctx.fillStyle = crew ? COLORS.crew : COLORS.foe;
  rr(ctx, x + 82, y + 56, Math.max(3, (bw * u.hp) / u.maxHp), 13, 3);
  ctx.fill();
  text(ctx, `${u.hp}/${u.maxHp}`, x + w - 10, y + 68, { size: 18, align: 'right' });
  // weight pips: the rule printed on every unit
  const iron = u.iron || u.status.tagged;
  const pips = crew ? weightPips(u.kind) : 3;
  text(ctx, 'WEIGHT', x + 82, y + 89, { size: 12, color: COLORS.muted });
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < pips ? (iron ? COLORS.magnet : COLORS.creamDim) : 'rgba(255,255,255,0.12)';
    rr(ctx, x + 134 + i * 13, y + 80, 10, 10, 2);
    ctx.fill();
  }
  text(ctx, iron ? 'IRON · PULLED' : 'NOT PULLED', x + 178, y + 89, { size: 12, color: iron ? COLORS.magnet : COLORS.creamDim });
  text(ctx, `MOVE ${u.move}`, x + w - 10, y + 89, { size: 14, color: COLORS.cream, align: 'right' });
  const st = listStatuses(u);
  st.slice(0, 4).forEach((s, i) => {
    ctx.fillStyle = alpha(s.color, 0.25);
    rr(ctx, x + 82 + i * 62, y + 94, 58, 14, 3);
    ctx.fill();
    text(ctx, `${s.name.toUpperCase()} ${s.rounds}`, x + 86 + i * 62, y + 105, { size: 10, color: s.color, max: 52 });
  });
  return h;
}

function bigNumber(ctx, label, value, x, y, w, color) {
  text(ctx, value, x + w / 2, y + 34, { size: 34, color, align: 'center' });
  text(ctx, label, x + w / 2, y + 52, { size: 12, color: COLORS.muted, align: 'center' });
}

function drawForecast(ctx, model, x, y, w) {
  const f = model.forecast;
  const h = 264;
  panel(ctx, x, y, w, h, { edge: f ? alpha(COLORS.gold, 0.55) : COLORS.panelEdge });
  if (!f && model.pullReport) {
    const r = model.pullReport;
    header(ctx, 'THE PULL', x + 10, y + 18, w - 20, 'what the field did');
    text(ctx, r.title, x + 12, y + 46, { size: 16, color: COLORS.magnet, max: w - 24 });
    // At most 5 lines at 15 px; the newest slides are the ones kept.
    const lines = [];
    for (const line of r.lines.length ? r.lines : ['Nothing slid: no iron was in reach.']) {
      for (const l of wrap(ctx, line, w - 30, `bold 15px ${FONT}`)) lines.push({ l, hot: line.includes('KO') || line.includes('INTO') });
    }
    lines.slice(0, 5).forEach((row, i) => text(ctx, row.l, x + 14, y + 80 + i * 30, { size: 15, color: row.hot ? COLORS.gold : COLORS.cream }));
    if (lines.length > 5) text(ctx, `+${lines.length - 5} more in the log`, x + w - 12, y + h - 12, { size: 13, color: COLORS.muted, align: 'right' });
    return h;
  }
  if (!f) {
    header(ctx, 'FORECAST', x + 10, y + 18, w - 20, model.forecastHint ?? '');
    const lines = wrap(ctx, model.idleText ?? 'Pick an ability (1-5) and a target to see damage, hit and kill odds and the chain the pull makes of it.', w - 24, `600 15px ${FONT}`);
    lines.slice(0, 3).forEach((l, i) => text(ctx, l, x + 12, y + 44 + i * 20, { size: 15, color: COLORS.creamDim, weight: '600' }));
    if (model.pullChain) {
      ctx.fillStyle = alpha(COLORS.magnet, 0.12);
      rr(ctx, x + 8, y + 108, w - 16, 140, 6);
      ctx.fill();
      text(ctx, 'IF YOU END THE TURN NOW', x + 16, y + 130, { size: 13, color: COLORS.magnet });
      const pl = wrap(ctx, model.pullChain, w - 32, `bold 15px ${FONT}`);
      pl.slice(0, 5).forEach((l, i) => text(ctx, l, x + 16, y + 154 + i * 19, { size: 15, color: COLORS.cream }));
    }
    return h;
  }
  header(ctx, 'FORECAST', x + 10, y + 18, w - 20, f.title);
  const colW = (w - 20) / 3;
  const colors = [COLORS.bad, COLORS.cream, f.kill > 0 ? COLORS.gold : COLORS.creamDim];
  f.big.forEach((b, i) => bigNumber(ctx, b.label, b.value, x + 10 + i * colW, y + 24, colW, colors[i]));
  // itemised breakdown, 14 px
  let ly = y + 98;
  const half = (w - 24) / 2;
  text(ctx, 'DAMAGE', x + 12, ly, { size: 12, color: COLORS.muted });
  text(ctx, 'HIT CHANCE', x + 14 + half, ly, { size: 12, color: COLORS.muted });
  const dmgParts = f.dmgParts.length ? f.dmgParts : [{ label: 'No damage', value: '' }];
  const hitParts = f.hitParts.length ? f.hitParts : [{ label: 'Sure thing', value: 100 }];
  for (let i = 0; i < 4; i += 1) {
    const yy = ly + 18 + i * 17;
    const d = dmgParts[i];
    if (d) {
      text(ctx, d.label, x + 12, yy, { size: 14, color: COLORS.creamDim, narrow: true, weight: '600', max: half - 40 });
      text(ctx, `${d.value}`, x + 10 + half - 4, yy, { size: 14, color: COLORS.cream, align: 'right', narrow: true });
    }
    const hp = hitParts[i];
    if (hp) {
      text(ctx, hp.label, x + 14 + half, yy, { size: 14, color: COLORS.creamDim, narrow: true, weight: '600', max: half - 40 });
      const v = typeof hp.value === 'number' ? (i === 0 ? `${hp.value}%` : `${hp.value > 0 ? '+' : ''}${hp.value}%`) : hp.value;
      text(ctx, v, x + w - 12, yy, { size: 14, color: typeof hp.value === 'number' && hp.value < 0 && i > 0 ? COLORS.bad : COLORS.cream, align: 'right', narrow: true });
    }
  }
  // chain
  ly = y + 172;
  ctx.fillStyle = alpha(COLORS.gold, 0.14);
  rr(ctx, x + 8, ly, w - 16, 70, 6);
  ctx.fill();
  text(ctx, 'CHAIN', x + 16, ly + 16, { size: 13, color: COLORS.gold });
  const cl = wrap(ctx, f.chain, w - 32, `bold 15px ${FONT}`);
  cl.slice(0, 3).forEach((l, i) => text(ctx, l, x + 16, ly + 34 + i * 16, { size: 15, color: COLORS.cream, max: w - 32 }));
  text(ctx, f.counter, x + 12, y + h - 10, { size: 13, color: f.counter.includes('-') ? COLORS.bad : COLORS.creamDim, narrow: true, max: w - 24 });
  return h;
}

function drawIntents(ctx, model, x, y, w) {
  const intents = model.intents ?? [];
  const rows = Math.min(intents.length, 5);
  const h = 32 + Math.max(1, rows) * 26;
  panel(ctx, x, y, w, h);
  header(ctx, 'ENEMY INTENTS', x + 10, y + 18, w - 20, 'after the pull, exact');
  if (!intents.length) text(ctx, model.intentNote ?? 'No Ironbound left to act', x + 12, y + 46, { size: 15, color: COLORS.creamDim });
  if (intents.length > 5) text(ctx, `+${intents.length - 5} more`, x + w - 10, y + 18, { size: 12, color: COLORS.muted, align: 'right' });
  intents.slice(0, 5).forEach((it, i) => {
    const yy = y + 46 + i * 26;
    ctx.fillStyle = it.kills ? COLORS.bad : COLORS.foe;
    ctx.beginPath();
    ctx.arc(x + 15, yy - 5, 4, 0, Math.PI * 2);
    ctx.fill();
    const foeName = it.name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    text(ctx, foeName, x + 25, yy, { size: 15, color: '#ffd8cc', narrow: true, max: 122 });
    let what;
    if (it.skip) what = 'stunned, skips';
    else if (it.target) what = `${it.attack} -> ${it.targetName.charAt(0) + it.targetName.slice(1).toLowerCase()}`;
    else what = 'advances';
    text(ctx, what, x + 152, yy, { size: 15, color: COLORS.cream, narrow: true, weight: '600', max: w - 208 });
    if (it.target) text(ctx, `-${it.dmg}${it.kills ? ' KO' : ''}`, x + w - 10, yy, { size: 17, color: it.kills ? COLORS.bad : COLORS.foe, align: 'right' });
  });
  return h;
}

export const LOG_LINES = 5;

/** The battle log: the last 5 lines at most, 15 px. Returns its height. */
function drawLog(ctx, model, x, y, w, maxH) {
  const maxLines = LOG_LINES;
  const lineH = Math.max(19, Math.min(23, Math.floor((maxH - 38) / maxLines)));
  const h = Math.min(maxH, 38 + maxLines * lineH);
  panel(ctx, x, y, w, h);
  header(ctx, 'BATTLE LOG', x + 10, y + 18, w - 20, 'newest last');
  const tones = { info: COLORS.creamDim, good: COLORS.good, bad: '#ff9a88', miss: COLORS.miss, pull: COLORS.magnet };
  const lines = [];
  for (let i = model.state.log.length - 1; i >= 0 && lines.length < maxLines; i -= 1) {
    const entry = model.state.log[i];
    const wrapped = wrap(ctx, entry.text, w - 30, `600 15px ${FONT_NARROW}`);
    for (let j = wrapped.length - 1; j >= 0 && lines.length < maxLines; j -= 1) lines.unshift({ text: wrapped[j], tone: entry.tone, cont: j > 0 });
  }
  lines.forEach((l, i) => text(ctx, l.text, x + (l.cont ? 22 : 12), y + 42 + i * lineH, { size: 15, color: tones[l.tone] ?? COLORS.creamDim, narrow: true, weight: '600' }));
  return h;
}

/**
 * WHY IT MISSED - FIX, in place of the battle log on the cover: the real miss from earlier in
 * the scene, its roll against the chance, every modifier that applied, a hit bar with the roll
 * marked, and the fix computed from those same rules. Five lines: who, roll, parts, bar, fix.
 */
function drawMissCard(ctx, miss, x, y, w, maxH) {
  const h = Math.min(maxH, 196);
  panel(ctx, x, y, w, h, { edge: alpha(COLORS.miss, 0.6) });
  header(ctx, 'WHY IT MISSED - FIX', x + 10, y + 18, w - 20, `round ${miss.round}`);
  text(ctx, `${miss.user} ${miss.ability.toUpperCase()} -> ${miss.victim}`, x + 12, y + 44, { size: 15, color: COLORS.cream, narrow: true, max: w - 24 });
  text(ctx, `ROLLED ${miss.roll} - NEEDED ${miss.chance} OR LESS`, x + 12, y + 72, { size: 21, color: COLORS.miss, max: w - 24 });
  const parts = miss.parts
    .map((p, i) => `${p.label.toUpperCase()} ${i === 0 ? `${p.value}%` : `${p.value > 0 ? '+' : ''}${p.value}%`}`)
    .join(' · ');
  const partLines = wrap(ctx, parts, w - 24, `bold 15px ${FONT_NARROW}`).slice(0, 2);
  partLines.forEach((l, i) => text(ctx, l, x + 12, y + 96 + i * 19, { size: 15, color: COLORS.creamDim, narrow: true }));
  // Hit bar: filled to the chance, the roll marked where it landed past the end of the fill.
  const barY = y + 96 + partLines.length * 19 + 8;
  const barW = w - 24;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 12, barY, barW, 16, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.good;
  rr(ctx, x + 12, barY, Math.max(6, (barW * miss.chance) / 100), 16, 4);
  ctx.fill();
  const rollX = x + 12 + (barW * Math.min(100, miss.roll)) / 100;
  ctx.fillStyle = COLORS.miss;
  ctx.fillRect(rollX - 2, barY - 5, 4, 26);
  text(ctx, `${miss.chance}% HIT`, x + 18, barY + 13, { size: 12, color: '#14240f' });
  text(ctx, `${miss.roll}`, Math.min(x + w - 16, rollX + 8), barY + 13, { size: 13, color: COLORS.miss });
  text(ctx, `FIX: ${miss.fix.label} -> ${miss.fix.chance}%`, x + 12, barY + 42, { size: 17, color: COLORS.good, max: w - 24 });
  return h;
}

/** The terrain key: a one-line header (click or L to open), or two columns of swatch, name and effect. */
function drawTerrainKey(ctx, model, x, y, w, maxH, regions) {
  const items = model.legend ?? [];
  const open = model.legendOpen && items.length;
  const rows = open ? Math.min(Math.ceil(items.length / 2), Math.floor((maxH - 30) / 28)) : 0;
  const h = 30 + rows * 28 + (open ? 4 : 0);
  panel(ctx, x, y, w, h);
  text(ctx, `TERRAIN KEY · ${items.length}`, x + 10, y + 20, { size: 13, color: COLORS.gold });
  text(ctx, open ? 'L or click: hide' : 'L or click: show', x + w - 10, y + 20, { size: 12, color: COLORS.creamDim, align: 'right', narrow: true });
  if (regions) regions.push({ x, y, w, h: 28, action: { type: 'legend' } });
  const colW = (w - 16) / 2;
  items.slice(0, rows * 2).forEach((it, i) => {
    const cx = x + 8 + (i % 2) * colW;
    const cy = y + 32 + Math.floor(i / 2) * 28;
    ctx.fillStyle = it.color;
    rr(ctx, cx, cy + 2, 13, 13, 3);
    ctx.fill();
    text(ctx, it.name, cx + 19, cy + 13, { size: 13, color: COLORS.cream, narrow: true, max: colW - 24 });
    text(ctx, it.legend, cx + 19, cy + 26, { size: 12, color: COLORS.creamDim, narrow: true, weight: '600', max: colW - 24 });
  });
  return h;
}

export function drawRightPanel(ctx, model, regions) {
  const L = LAYOUT.panel;
  // A calm backdrop for the whole column so the scene never shows through the numbers.
  ctx.fillStyle = 'rgba(22,19,22,0.88)';
  ctx.fillRect(L.x - 6, L.y - 6, L.w + 12, L.h + 14);
  let y = L.y;
  y += drawUnitCard(ctx, model, L.x, y, L.w) + 6;
  y += drawForecast(ctx, model, L.x, y, L.w) + 6;
  y += drawIntents(ctx, model, L.x, y, L.w) + 6;
  const bottom = L.y + L.h;
  const keyRoom = model.legendOpen ? 90 : 30;
  const cardRoom = bottom - y - keyRoom - 6;
  // The cover swaps the log for the miss card; every other screen keeps the log.
  y += (model.coverMiss && model.lastMiss
    ? drawMissCard(ctx, model.lastMiss, L.x, y, L.w, cardRoom)
    : drawLog(ctx, model, L.x, y, L.w, cardRoom)) + 6;
  drawTerrainKey(ctx, model, L.x, y, L.w, bottom - y, regions);
}

// ------------------------------------------------------------------ ability bar

const GLYPHS = {
  hammer(ctx, x, y) {
    ctx.fillRect(x - 7, y - 8, 14, 7);
    ctx.fillRect(x - 1.5, y - 1, 3, 10);
  },
  magnet(ctx, x, y) {
    drawHorseshoe(ctx, x, y + 8, 16, false);
  },
  lift(ctx, x, y) {
    drawHorseshoe(ctx, x, y + 10, 13, false);
    ctx.fillRect(x - 1, y - 9, 2, 6);
  },
  flip(ctx, x, y) {
    drawHorseshoe(ctx, x, y + 8, 16, true);
  },
  lever(ctx, x, y) {
    ctx.fillRect(x - 7, y + 4, 14, 4);
    ctx.fillRect(x - 1, y - 8, 3, 13);
  },
  hook(ctx, x, y) {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x, y + 3);
    ctx.arc(x - 4, y + 3, 4, 0, Math.PI, false);
    ctx.stroke();
  },
  tag(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 6);
    ctx.lineTo(x + 4, y - 6);
    ctx.lineTo(x + 9, y);
    ctx.lineTo(x + 4, y + 6);
    ctx.lineTo(x - 8, y + 6);
    ctx.closePath();
    ctx.fill();
  },
  chisel(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 2, y - 9);
    ctx.lineTo(x + 2, y - 9);
    ctx.lineTo(x + 3, y + 7);
    ctx.lineTo(x, y + 10);
    ctx.lineTo(x - 3, y + 7);
    ctx.closePath();
    ctx.fill();
  },
  anchor(ctx, x, y) {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x, y + 8);
    ctx.moveTo(x - 7, y + 2);
    ctx.quadraticCurveTo(x, y + 12, x + 7, y + 2);
    ctx.moveTo(x - 5, y - 5);
    ctx.lineTo(x + 5, y - 5);
    ctx.stroke();
  },
  stone(ctx, x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fill();
  },
  snare(ctx, x, y) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.stroke();
  },
  eye(ctx, x, y) {
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 9, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  },
  push(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 4);
    ctx.lineTo(x + 2, y - 4);
    ctx.lineTo(x + 2, y - 9);
    ctx.lineTo(x + 9, y);
    ctx.lineTo(x + 2, y + 9);
    ctx.lineTo(x + 2, y + 4);
    ctx.lineTo(x - 8, y + 4);
    ctx.closePath();
    ctx.fill();
  },
  rubble(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 7);
    ctx.lineTo(x - 5, y - 3);
    ctx.lineTo(x, y + 1);
    ctx.lineTo(x + 4, y - 7);
    ctx.lineTo(x + 9, y + 7);
    ctx.closePath();
    ctx.fill();
  },
  brace(ctx, x, y) {
    ctx.fillRect(x - 7, y - 8, 14, 16);
  },
  heal(ctx, x, y) {
    ctx.fillRect(x - 2, y - 8, 4, 16);
    ctx.fillRect(x - 8, y - 2, 16, 4);
  },
  pick(ctx, x, y) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 9, y - 4);
    ctx.quadraticCurveTo(x, y - 11, x + 9, y - 4);
    ctx.stroke();
    ctx.fillRect(x - 1, y - 7, 3, 16);
  },
  pit(ctx, x, y) {
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 1, y - 10, 2, 7);
  },
  fill(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 7);
    ctx.lineTo(x, y - 6);
    ctx.lineTo(x + 9, y + 7);
    ctx.closePath();
    ctx.fill();
  },
  sand(ctx, x, y) {
    for (const [dx, dy] of [[-6, 4], [0, 4], [6, 4], [-3, -1], [3, -1], [0, -6]]) ctx.fillRect(x + dx - 1.5, y + dy - 1.5, 3, 3);
  },
  plank(ctx, x, y) {
    ctx.fillRect(x - 9, y - 3, 18, 6);
    ctx.fillRect(x - 7, y + 3, 2, 5);
    ctx.fillRect(x + 5, y + 3, 2, 5);
  },
  crate(ctx, x, y) {
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 7, y - 7, 14, 14);
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 7);
    ctx.lineTo(x + 7, y + 7);
    ctx.stroke();
  },
  raise(ctx, x, y) {
    ctx.fillRect(x - 8, y + 2, 16, 6);
    ctx.beginPath();
    ctx.moveTo(x - 5, y - 1);
    ctx.lineTo(x, y - 9);
    ctx.lineTo(x + 5, y - 1);
    ctx.closePath();
    ctx.fill();
  },
  rally(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 3);
    ctx.lineTo(x + 6, y - 9);
    ctx.lineTo(x + 6, y + 9);
    ctx.lineTo(x - 8, y + 3);
    ctx.closePath();
    ctx.fill();
  },
  drop(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.quadraticCurveTo(x + 8, y + 1, x, y + 8);
    ctx.quadraticCurveTo(x - 8, y + 1, x, y - 9);
    ctx.fill();
  },
  staff(ctx, x, y) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 6, y + 9);
    ctx.lineTo(x + 6, y - 9);
    ctx.stroke();
  },
  spark(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x + 2, y - 10);
    ctx.lineTo(x - 6, y + 1);
    ctx.lineTo(x, y + 1);
    ctx.lineTo(x - 3, y + 10);
    ctx.lineTo(x + 6, y - 2);
    ctx.lineTo(x, y - 2);
    ctx.closePath();
    ctx.fill();
  },
  surge(ctx, x, y) {
    drawHorseshoe(ctx, x - 2, y + 8, 13, false);
    ctx.fillRect(x + 6, y - 8, 2, 6);
    ctx.fillRect(x + 4, y - 6, 6, 2);
  },
  shield(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x - 7, y - 8);
    ctx.lineTo(x + 7, y - 8);
    ctx.lineTo(x + 7, y + 1);
    ctx.lineTo(x, y + 9);
    ctx.lineTo(x - 7, y + 1);
    ctx.closePath();
    ctx.fill();
  },
  fire(ctx, x, y) {
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.quadraticCurveTo(x + 9, y, x + 5, y + 8);
    ctx.lineTo(x - 5, y + 8);
    ctx.quadraticCurveTo(x - 9, y, x, y - 10);
    ctx.fill();
  },
  wind(ctx, x, y) {
    ctx.lineWidth = 2.2;
    for (const dy of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.moveTo(x - 9, y + dy);
      ctx.lineTo(x + 6 - Math.abs(dy) * 0.4, y + dy);
      ctx.stroke();
    }
  },
};

export function drawGlyph(ctx, icon, x, y, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  (GLYPHS[icon] ?? GLYPHS.stone)(ctx, x, y);
  ctx.restore();
}

export function drawAbilityBar(ctx, model, regions) {
  const L = LAYOUT.bar;
  const cardW = 124;
  const gap = 5;
  model.abilities.forEach((a, i) => {
    const x = L.x + i * (cardW + gap);
    const y = L.y;
    const off = a.disabled;
    panel(ctx, x, y, cardW, L.h, {
      fill: a.selected ? 'rgba(90,64,24,0.95)' : off ? 'rgba(33,30,34,0.7)' : COLORS.panel,
      edge: a.selected ? COLORS.gold : off ? 'rgba(255,255,255,0.08)' : COLORS.panelEdge,
    });
    ctx.fillStyle = off ? '#4a4440' : COLORS.gold;
    rr(ctx, x + 6, y + 6, 20, 20, 4);
    ctx.fill();
    text(ctx, `${i + 1}`, x + 16, y + 21, { size: 14, color: '#20160f', align: 'center' });
    drawGlyph(ctx, a.icon, x + cardW - 16, y + 17, off ? '#6a625a' : COLORS.cream);
    text(ctx, a.name, x + 32, y + 21, { size: 13, color: off ? '#7a7066' : COLORS.cream, max: cardW - 54 });
    // One big line only: the odds and the damage, or the status it leaves. No small print.
    text(ctx, off && a.reason !== 'wait' ? a.reason : a.big, x + 8, y + 52, { size: 16, color: off ? '#7a7066' : COLORS.gold, narrow: true, max: cardW - 14 });
    if (!off && regions) regions.push({ x, y, w: cardW, h: L.h, action: { type: 'ability', id: a.id } });
  });
  // Undo and End Turn.
  const ux = L.x + 5 * (cardW + gap);
  const uw = 96;
  panel(ctx, ux, L.y, uw, L.h, { edge: model.canUndo ? COLORS.panelEdge : 'rgba(255,255,255,0.08)' });
  text(ctx, 'UNDO MOVE', ux + uw / 2, L.y + 28, { size: 13, color: model.canUndo ? COLORS.cream : '#6a625a', align: 'center' });
  text(ctx, '[Z]', ux + uw / 2, L.y + 48, { size: 12, color: COLORS.muted, align: 'center' });
  if (model.canUndo && regions) regions.push({ x: ux, y: L.y, w: uw, h: L.h, action: { type: 'undo' } });
  const ex = ux + uw + gap;
  const ew = L.x + L.w - ex;
  const confirm = model.confirmEnd;
  ctx.fillStyle = confirm ? '#b8321c' : model.crewLeft === 0 ? '#c98a22' : '#7a4a1c';
  rr(ctx, ex, L.y, ew, L.h, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, confirm ? 'CONFIRM END TURN?' : 'END TURN', ex + ew / 2, L.y + 28, { size: confirm ? 14 : 18, color: '#fff4dc', align: 'center' });
  const sub = confirm ? 'E / Enter again · Esc cancels' : model.crewLeft ? `${model.crewLeft} crew still to act [E]` : 'all crew acted [E]';
  text(ctx, sub, ex + ew / 2, L.y + 49, { size: 12, color: '#ffe2b8', align: 'center', narrow: true });
  if (regions) regions.push({ x: ex, y: L.y, w: ew, h: L.h, action: { type: 'end' } });
}

export function drawHints(ctx, line) {
  const L = LAYOUT.hints;
  text(ctx, line, L.x + 2, L.y + 15, { size: 12, color: COLORS.creamDim, narrow: true, weight: '600', max: L.w });
}

/**
 * The PLAN ribbon under the board: the whole turn in one line, from the forecast and the exact
 * intents. It sits over the water at the board's foot, above the ability bar.
 */
export function drawPlanRibbon(ctx, plan) {
  if (!plan) return;
  const x = LAYOUT.board.x + 8;
  const w = LAYOUT.board.w - 16;
  const y = LAYOUT.bar.y - 42;
  ctx.fillStyle = 'rgba(24,19,16,0.92)';
  rr(ctx, x, y, w, 36, 8);
  ctx.fill();
  ctx.strokeStyle = alpha(COLORS.gold, 0.65);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  let size = 17;
  ctx.font = `bold ${size}px ${FONT_NARROW}`;
  while (size > 13 && ctx.measureText(plan).width > w - 28) {
    size -= 1;
    ctx.font = `bold ${size}px ${FONT_NARROW}`;
  }
  text(ctx, plan, x + w / 2, y + 24, { size, color: COLORS.cream, align: 'center', narrow: true, max: w - 24 });
}

/** The content strip with the counts from the data tables, full width along the very bottom (the cover shows it). */
export function drawContentStrip(ctx) {
  const y = LAYOUT.height - 26;
  ctx.fillStyle = 'rgba(20,16,18,0.96)';
  ctx.fillRect(0, y, LAYOUT.width, 26);
  ctx.fillStyle = alpha(COLORS.gold, 0.7);
  ctx.fillRect(0, y, LAYOUT.width, 1);
  text(ctx, contentStrip(), LAYOUT.width / 2, y + 19, { size: 16, color: COLORS.gold, align: 'center', max: LAYOUT.width - 16 });
}

/** A phase banner across the board ("THE PULL", "IRONBOUND TURN"). */
export const BANNER_SLOT = { x: 501, y: 125 };

export function drawBanner(ctx, label, sub, color) {
  // Sits in the sky strip between the gauge and the objective, clear of every figure.
  const w = 336;
  const x = BANNER_SLOT.x - w / 2;
  const y = BANNER_SLOT.y - 29;
  ctx.fillStyle = 'rgba(25,20,22,0.88)';
  rr(ctx, x, y, w, 58, 10);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + 30, { size: 26, color, align: 'center' });
  if (sub) text(ctx, sub, x + w / 2, y + 49, { size: 13, color: COLORS.cream, align: 'center', max: w - 20 });
}

/** A combo callout ("CHAIN PULL x3", or the forecast's "1 INTO THE PIT!"). */
export function drawCallout(ctx, label, sub, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.06);
  let size = 34;
  ctx.font = `bold ${size}px ${FONT}`;
  while (size > 22 && ctx.measureText(label).width > 330) {
    size -= 2;
    ctx.font = `bold ${size}px ${FONT}`;
  }
  ctx.font = `bold 14px ${FONT_NARROW}`;
  const subW = sub ? ctx.measureText(sub).width : 0;
  ctx.font = `bold ${size}px ${FONT}`;
  const w = Math.max(ctx.measureText(label).width, subW, 160) + 40;
  ctx.fillStyle = '#ffcf4a';
  rr(ctx, -w / 2, -30, w, sub ? 68 : 46, 10);
  ctx.fill();
  ctx.strokeStyle = '#4a2a10';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, label, 0, 4, { size, color: '#3a1a08', align: 'center' });
  if (sub) text(ctx, sub, 0, 27, { size: 14, color: '#5a2a10', align: 'center', narrow: true });
  ctx.restore();
}
