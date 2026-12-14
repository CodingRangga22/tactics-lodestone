// Draws every figure in code: Stonewright crew (humanoids with class gear and the teal crew sash) and the Ironbound body plans, plus HP bars.
import { CLASSES } from './classes.js';
import { ENEMIES } from './enemies.js';
import { drawHorseshoe } from './render-board.js';
import { COLORS, FONT, alpha, shade } from './palette.js';
import { listStatuses } from './statuses.js';

const SASH = '#2fd3c0';
const SKIN = ['#e2b48a', '#c98c5f', '#a8704a', '#edc6a0', '#8d5a3b'];
const IRON = '#8d969f';
const IRON_DARK = '#4c535b';
const RIVET = '#e08a45';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Two-tone fill: the sun-side (left) half lighter, the far half darker. */
function twoTone(ctx, base, x0, x1) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, shade(base, 1.18));
  g.addColorStop(0.48, shade(base, 1.0));
  g.addColorStop(0.52, shade(base, 0.78));
  g.addColorStop(1, shade(base, 0.66));
  return g;
}

function rim(ctx, draw) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,226,170,0.85)';
  ctx.lineWidth = 1.4;
  draw();
  ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------ crew

function drawCrew(ctx, unit, s, carrying) {
  const cls = CLASSES[unit.kind];
  const skin = SKIN[(unit.id.charCodeAt(1) ?? 0) % SKIN.length];
  const broad = unit.kind === 'mason' ? 1.18 : 1;
  ctx.save();
  ctx.scale(s, s);
  // Lodestone on the Foreman's back.
  if (carrying) {
    ctx.save();
    const glow = ctx.createRadialGradient(8, -44, 2, 8, -44, 22);
    glow.addColorStop(0, alpha(COLORS.magnet, 0.6));
    glow.addColorStop(1, alpha(COLORS.magnet, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(-16, -68, 48, 48);
    drawHorseshoe(ctx, 9, -34, 20, false);
    ctx.restore();
  }
  // Gear behind the body.
  if (cls.gear === 'sledge') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -26);
    ctx.lineTo(14, -62);
    ctx.stroke();
    ctx.fillStyle = '#6f7a84';
    ctx.save();
    ctx.translate(14, -62);
    ctx.rotate(-0.98);
    rr(ctx, -9, -5, 18, 10, 2);
    ctx.fill();
    ctx.fillStyle = '#aab4bd';
    ctx.fillRect(-9, -5, 18, 3);
    ctx.restore();
  }
  // Legs and boots.
  const boot = cls.iron ? '#5d6670' : '#3c2a1f';
  ctx.fillStyle = '#4b3b2f';
  rr(ctx, -8 * broad, -24, 7 * broad, 18, 2);
  ctx.fill();
  ctx.fillStyle = '#3f3127';
  rr(ctx, 1 * broad, -24, 7 * broad, 18, 2);
  ctx.fill();
  ctx.fillStyle = boot;
  rr(ctx, -9 * broad, -8, 9 * broad, 8, 2);
  ctx.fill();
  rr(ctx, 1 * broad, -8, 9 * broad, 8, 2);
  ctx.fill();
  if (cls.iron) {
    ctx.fillStyle = RIVET;
    for (const bx of [-6, 4]) ctx.fillRect(bx * broad, -6, 2, 2);
  }
  // Torso: tunic in the class colour.
  const tw = 12 * broad;
  ctx.fillStyle = twoTone(ctx, cls.cloth, -tw, tw);
  ctx.beginPath();
  ctx.moveTo(-tw, -46);
  ctx.lineTo(tw, -46);
  ctx.lineTo(tw - 2, -22);
  ctx.lineTo(-tw + 2, -22);
  ctx.closePath();
  ctx.fill();
  rim(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-tw, -45);
    ctx.lineTo(-tw + 2, -23);
  });
  // The crew sash (team colour) and belt.
  ctx.strokeStyle = SASH;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-tw + 2, -45);
  ctx.lineTo(tw - 3, -25);
  ctx.stroke();
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(-tw + 2, -25, tw * 2 - 4, 3);
  ctx.fillStyle = '#e0b45a';
  ctx.fillRect(-2, -25, 4, 3);
  // Arms.
  ctx.strokeStyle = shade(cls.cloth, 0.85);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const pose = cls.gear;
  ctx.beginPath();
  ctx.moveTo(-tw + 1, -43);
  if (pose === 'sling') ctx.lineTo(-tw - 6, -62);
  else ctx.lineTo(-tw - 3, -27);
  ctx.moveTo(tw - 1, -43);
  if (pose === 'hook') ctx.lineTo(tw + 10, -36);
  else if (pose === 'sledge') ctx.lineTo(tw - 4, -30);
  else ctx.lineTo(tw + 3, -27);
  ctx.stroke();
  // Neck scarf.
  ctx.fillStyle = SASH;
  rr(ctx, -7, -49, 14, 5, 2);
  ctx.fill();
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -56, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(skin, 0.75);
  ctx.beginPath();
  ctx.arc(0, -56, 7.5, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  rim(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, -56, 7.5, Math.PI * 0.6, Math.PI * 1.4);
  });
  ctx.fillStyle = '#2a1d16';
  ctx.fillRect(1, -58, 2, 2);
  // Hats.
  if (cls.hat === 'brim') {
    ctx.fillStyle = '#c8995a';
    ctx.beginPath();
    ctx.ellipse(0, -61, 13, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8783f';
    rr(ctx, -7, -71, 14, 10, 3);
    ctx.fill();
    ctx.fillStyle = SASH;
    ctx.fillRect(-7, -64, 14, 2);
  } else if (cls.hat === 'hood') {
    ctx.fillStyle = shade(cls.cloth, 0.7);
    ctx.beginPath();
    ctx.moveTo(-9, -52);
    ctx.quadraticCurveTo(-10, -68, 3, -72);
    ctx.quadraticCurveTo(10, -64, 9, -52);
    ctx.quadraticCurveTo(4, -60, -9, -52);
    ctx.fill();
  } else if (cls.hat === 'band') {
    ctx.fillStyle = '#3a2418';
    ctx.beginPath();
    ctx.arc(0, -58, 7.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d23d2c';
    ctx.fillRect(-8, -60, 16, 3);
    ctx.beginPath();
    ctx.moveTo(-8, -60);
    ctx.lineTo(-14, -55);
    ctx.lineTo(-12, -60);
    ctx.fill();
  } else if (cls.hat === 'helm') {
    ctx.fillStyle = '#7d8791';
    ctx.beginPath();
    ctx.arc(0, -58, 8.6, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#5a636c';
    ctx.fillRect(-9, -59, 18, 3);
    ctx.fillRect(-1, -59, 3, 8);
    ctx.fillStyle = RIVET;
    ctx.fillRect(-6, -58, 2, 2);
    ctx.fillRect(5, -58, 2, 2);
  }
  // Gear in front.
  if (pose === 'hook') {
    ctx.strokeStyle = '#c7a26a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-8, -38, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#d7dde2';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tw + 10, -36);
    ctx.lineTo(tw + 14, -44);
    ctx.arc(tw + 18, -44, 4, Math.PI, Math.PI * 0.1, true);
    ctx.stroke();
  }
  if (pose === 'sling') {
    ctx.strokeStyle = '#d9c39a';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-tw - 6, -62);
    ctx.quadraticCurveTo(-tw - 18, -78, -tw + 2, -80);
    ctx.stroke();
    ctx.fillStyle = '#ece0c8';
    ctx.beginPath();
    ctx.arc(-tw + 3, -80, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.5)';
    ctx.beginPath();
    ctx.arc(-tw - 6, -72, 12, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
  if (pose === 'slab') {
    ctx.fillStyle = twoTone(ctx, '#c8a477', -12, 16);
    rr(ctx, 2, -44, 16, 30, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(5, -36);
    ctx.lineTo(15, -33);
    ctx.moveTo(6, -26);
    ctx.lineTo(14, -24);
    ctx.stroke();
    ctx.strokeStyle = '#5d6670';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, -44, 16, 30);
  }
  ctx.restore();
}

// ------------------------------------------------------------------ the Ironbound

function rivets(ctx, pts) {
  ctx.fillStyle = RIVET;
  for (const [x, y] of pts) {
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function eye(ctx, x, y, r = 2) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, '#fff2b0');
  g.addColorStop(0.3, '#ff8a2a');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawHound(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = IRON_DARK;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  for (const [x, k] of [[-14, 1], [-8, -1], [10, 1], [15, -1]]) {
    ctx.beginPath();
    ctx.moveTo(x, -16);
    ctx.lineTo(x + k * 3, -8);
    ctx.lineTo(x, -1);
    ctx.stroke();
  }
  ctx.fillStyle = twoTone(ctx, IRON, -22, 22);
  ctx.beginPath();
  ctx.ellipse(0, -20, 21, 9, -0.05, 0, Math.PI * 2);
  ctx.fill();
  // spine plates
  ctx.fillStyle = IRON_DARK;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-12 + i * 7, -28);
    ctx.lineTo(-9 + i * 7, -34);
    ctx.lineTo(-6 + i * 7, -28);
    ctx.fill();
  }
  // tail
  ctx.strokeStyle = IRON_DARK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(19, -22);
  ctx.lineTo(28, -30);
  ctx.stroke();
  // head and jaw
  ctx.fillStyle = twoTone(ctx, '#9aa3ab', -34, -14);
  ctx.beginPath();
  ctx.moveTo(-17, -28);
  ctx.lineTo(-32, -26);
  ctx.lineTo(-34, -20);
  ctx.lineTo(-17, -16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = IRON_DARK;
  ctx.beginPath();
  ctx.moveTo(-18, -16);
  ctx.lineTo(-33, -17);
  ctx.lineTo(-30, -12);
  ctx.lineTo(-18, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8e8e0';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(-31 + i * 3.4, -17, 1.6, 2.4);
  // ears
  ctx.fillStyle = IRON_DARK;
  ctx.beginPath();
  ctx.moveTo(-20, -28);
  ctx.lineTo(-17, -36);
  ctx.lineTo(-15, -27);
  ctx.fill();
  eye(ctx, -26, -24, 1.8);
  rivets(ctx, [[-8, -20], [-1, -18], [6, -20], [13, -19]]);
  rim(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(0, -20, 21, 9, -0.05, Math.PI * 0.75, Math.PI * 1.3);
  });
  ctx.restore();
}

function drawGolem(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  // legs
  ctx.fillStyle = IRON_DARK;
  rr(ctx, -15, -22, 11, 22, 3);
  ctx.fill();
  rr(ctx, 4, -22, 11, 22, 3);
  ctx.fill();
  // body
  ctx.fillStyle = twoTone(ctx, '#868f98', -22, 22);
  rr(ctx, -21, -62, 42, 42, 8);
  ctx.fill();
  // furnace grill
  const fg = ctx.createRadialGradient(0, -40, 2, 0, -40, 14);
  fg.addColorStop(0, '#ffd27a');
  fg.addColorStop(0.5, '#ff7a2a');
  fg.addColorStop(1, '#5a1c0c');
  ctx.fillStyle = fg;
  rr(ctx, -10, -49, 20, 16, 3);
  ctx.fill();
  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-8 + i * 5.3, -49);
    ctx.lineTo(-8 + i * 5.3, -33);
    ctx.stroke();
  }
  // shoulders and arms
  ctx.fillStyle = twoTone(ctx, '#9aa3ab', -32, 32);
  ctx.beginPath();
  ctx.arc(-22, -58, 9, 0, Math.PI * 2);
  ctx.arc(22, -58, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = IRON_DARK;
  rr(ctx, -33, -56, 10, 30, 4);
  ctx.fill();
  rr(ctx, 23, -56, 10, 30, 4);
  ctx.fill();
  ctx.fillStyle = '#6b737b';
  rr(ctx, -35, -30, 14, 12, 4);
  ctx.fill();
  rr(ctx, 21, -30, 14, 12, 4);
  ctx.fill();
  // head
  ctx.fillStyle = twoTone(ctx, '#9aa3ab', -9, 9);
  rr(ctx, -9, -75, 18, 14, 4);
  ctx.fill();
  ctx.fillStyle = '#20160f';
  ctx.fillRect(-6, -70, 12, 3);
  eye(ctx, -2, -68.5, 1.6);
  eye(ctx, 3, -68.5, 1.6);
  rivets(ctx, [[-17, -58], [17, -58], [-16, -26], [16, -26], [-16, -44], [16, -44]]);
  rim(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-21, -56);
    ctx.lineTo(-21, -26);
  });
  ctx.restore();
}

function drawCrawler(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = IRON_DARK;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i += 1) {
    const side = i < 3 ? -1 : 1;
    const k = i % 3;
    ctx.beginPath();
    ctx.moveTo(side * 8, -16);
    ctx.lineTo(side * (20 + k * 3), -26 + k * 2);
    ctx.lineTo(side * (24 + k * 4), -1 - k);
    ctx.stroke();
  }
  ctx.fillStyle = twoTone(ctx, IRON, -18, 18);
  ctx.beginPath();
  ctx.ellipse(0, -20, 17, 12, 0, Math.PI, 0);
  ctx.lineTo(17, -14);
  ctx.quadraticCurveTo(0, -8, -17, -14);
  ctx.closePath();
  ctx.fill();
  // slag sack
  const sg = ctx.createRadialGradient(4, -14, 1, 4, -14, 9);
  sg.addColorStop(0, '#ffcf6a');
  sg.addColorStop(0.6, '#e2551f');
  sg.addColorStop(1, '#6b200c');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(6, -12, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // copper bands
  ctx.strokeStyle = RIVET;
  ctx.lineWidth = 2;
  for (const r of [8, 13]) {
    ctx.beginPath();
    ctx.ellipse(0, -20, r, r * 0.75, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
  }
  eye(ctx, -9, -20, 1.4);
  eye(ctx, -5, -23, 1.4);
  eye(ctx, -12, -24, 1.1);
  rim(ctx, () => {
    ctx.beginPath();
    ctx.ellipse(0, -20, 17, 12, 0, Math.PI * 1.05, Math.PI * 1.45);
  });
  ctx.restore();
}

function drawKnight(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  // cape
  ctx.fillStyle = '#7a2a22';
  ctx.beginPath();
  ctx.moveTo(-11, -50);
  ctx.lineTo(13, -50);
  ctx.lineTo(16, -10);
  ctx.lineTo(-6, -12);
  ctx.closePath();
  ctx.fill();
  // pike behind
  ctx.strokeStyle = '#5a3d24';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.lineTo(-10, -86);
  ctx.stroke();
  ctx.fillStyle = '#c7cfd6';
  ctx.beginPath();
  ctx.moveTo(-10, -86);
  ctx.lineTo(-14, -98);
  ctx.lineTo(-6, -88);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = RIVET;
  ctx.fillRect(-9, -84, 4, 3);
  // legs
  ctx.fillStyle = IRON_DARK;
  rr(ctx, -9, -26, 8, 24, 2);
  ctx.fill();
  rr(ctx, 1, -26, 8, 24, 2);
  ctx.fill();
  ctx.fillStyle = '#3a4047';
  rr(ctx, -10, -6, 10, 6, 2);
  ctx.fill();
  rr(ctx, 1, -6, 10, 6, 2);
  ctx.fill();
  // breastplate
  ctx.fillStyle = twoTone(ctx, '#959ea7', -13, 13);
  ctx.beginPath();
  ctx.moveTo(-13, -52);
  ctx.lineTo(13, -52);
  ctx.lineTo(10, -26);
  ctx.lineTo(-10, -26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = RIVET;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.lineTo(0, -27);
  ctx.stroke();
  // pauldrons and arm
  ctx.fillStyle = '#a7b0b8';
  ctx.beginPath();
  ctx.ellipse(-13, -50, 6, 4, -0.3, 0, Math.PI * 2);
  ctx.ellipse(13, -50, 6, 4, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = IRON_DARK;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -48);
  ctx.lineTo(-4, -40);
  ctx.stroke();
  // helm with a T visor and plume
  ctx.fillStyle = twoTone(ctx, '#9aa3ab', -9, 9);
  rr(ctx, -8, -70, 16, 17, 5);
  ctx.fill();
  ctx.fillStyle = '#1a1310';
  ctx.fillRect(-6, -64, 12, 2.5);
  ctx.fillRect(-1.2, -64, 2.4, 8);
  eye(ctx, -3, -63, 1.2);
  ctx.fillStyle = '#e25a2c';
  ctx.beginPath();
  ctx.moveTo(-2, -70);
  ctx.quadraticCurveTo(8, -84, 18, -74);
  ctx.quadraticCurveTo(8, -76, 2, -68);
  ctx.closePath();
  ctx.fill();
  rivets(ctx, [[-9, -48], [9, -48], [-8, -30], [8, -30]]);
  rim(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-13, -52);
    ctx.lineTo(-10, -26);
  });
  ctx.restore();
}

const FOE_DRAW = { hound: drawHound, golem: drawGolem, crawler: drawCrawler, knight: drawKnight };

/** Height in pixels of a unit's figure at scale 1 (for bars and bubbles above it). */
export function figureHeight(unit) {
  if (unit.side === 'crew') return 76;
  const body = ENEMIES[unit.kind]?.body;
  return { hound: 40, golem: 80, crawler: 34, knight: 84 }[body] ?? 70;
}

/**
 * Draw one unit with its feet at (sx, sy). opts: s (scale), face (-1 left, 1 right), dim,
 * selected, carrying (the Foreman with the Lodestone), alpha, sink (0-1 for a fall).
 */
export function drawUnit(ctx, unit, sx, sy, opts) {
  const s = opts.s;
  ctx.save();
  ctx.translate(sx, sy + (opts.sink ?? 0) * 30 * s);
  ctx.globalAlpha = opts.alpha ?? 1;
  // shadow
  ctx.fillStyle = 'rgba(30,15,5,0.35)';
  ctx.beginPath();
  ctx.ellipse(3 * s, 0, 18 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  if (opts.selected) {
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (opts.ironGlow) {
    ctx.strokeStyle = alpha(COLORS.magnet, 0.75);
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 20 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (opts.face < 0) ctx.scale(-1, 1);
  if (unit.side === 'crew') drawCrew(ctx, unit, s, opts.carrying);
  else (FOE_DRAW[ENEMIES[unit.kind]?.body] ?? drawKnight)(ctx, s * (unit.boss ? 1.3 : 1));
  ctx.restore();
}

/** HP bar with its number, status pips and an iron mark, above a figure whose head is at (sx, topY). */
export function drawHpBar(ctx, unit, sx, topY, opts = {}) {
  const w = 44;
  const h = 7;
  const x = sx - w / 2;
  const y = topY - 14;
  const crew = unit.side === 'crew';
  ctx.fillStyle = 'rgba(20,14,12,0.85)';
  rr(ctx, x - 2, y - 2, w + 4, h + 4, 3);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = crew ? COLORS.crew : COLORS.foe;
  rr(ctx, x, y, Math.max(2, w * frac), h, 2);
  ctx.fill();
  if (opts.preview !== undefined && opts.preview < unit.hp) {
    const pf = Math.max(0, opts.preview / unit.maxHp);
    ctx.fillStyle = 'rgba(255,240,200,0.85)';
    ctx.fillRect(x + w * pf, y, w * (frac - pf), h);
  }
  // number
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(15,10,8,0.95)';
  const label = `${unit.hp}`;
  ctx.strokeText(label, x + w + 5, y + h / 2 + 0.5);
  ctx.fillStyle = crew ? '#c9fff3' : '#ffd8cc';
  ctx.fillText(label, x + w + 5, y + h / 2 + 0.5);
  // iron mark
  if (opts.iron) {
    ctx.fillStyle = COLORS.magnet;
    ctx.beginPath();
    ctx.arc(x - 9, y + h / 2, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10304a';
    ctx.font = `bold 8px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Fe', x - 9, y + h / 2 + 0.5);
  }
  // statuses
  const st = listStatuses(unit);
  st.forEach((s, i) => {
    const px = x + i * 22;
    const py = y - 13;
    ctx.fillStyle = 'rgba(20,14,12,0.85)';
    rr(ctx, px, py, 20, 10, 2);
    ctx.fill();
    ctx.fillStyle = s.color;
    ctx.font = `bold 8px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.short, px + 10, py + 5.5);
  });
  if (opts.done) {
    ctx.fillStyle = 'rgba(20,14,12,0.85)';
    rr(ctx, x - 20, y - 2, 14, 11, 3);
    ctx.fill();
    ctx.strokeStyle = COLORS.creamDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 17, y + 4);
    ctx.lineTo(x - 14, y + 7);
    ctx.lineTo(x - 9, y);
    ctx.stroke();
  }
}
