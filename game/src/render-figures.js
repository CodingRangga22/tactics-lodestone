// Draws every figure in code: Stonewright crew (humanoids with class gear and the teal crew sash) and the Ironbound body plans, plus HP bars.
import { CLASSES } from './classes.js';
import { drawHorseshoe } from './render-board.js';
import { drawFoe, foeFigureHeight } from './render-foes.js';
import { COLORS, FONT, alpha, shade } from './palette.js';
import { listStatuses } from './statuses.js';

const SASH = '#2fd3c0';
const SKIN = ['#e2b48a', '#c98c5f', '#a8704a', '#edc6a0', '#8d5a3b'];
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
  const broad = { mason: 1.18, warden: 1.24, quarrier: 1.1, mender: 0.92, coilwright: 0.94 }[unit.kind] ?? 1;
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
  drawGearBehind(ctx, cls.gear);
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
  if (pose === 'sling' || pose === 'coil') ctx.lineTo(-tw - 6, -62);
  else if (pose === 'shield' || pose === 'bellows') ctx.lineTo(-tw - 8, -36);
  else ctx.lineTo(-tw - 3, -27);
  ctx.moveTo(tw - 1, -43);
  if (pose === 'hook' || pose === 'pick' || pose === 'plank') ctx.lineTo(tw + 10, -36);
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
  } else if (cls.hat === 'cap') {
    ctx.fillStyle = '#6a4a2e';
    ctx.beginPath();
    ctx.arc(0, -59, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(0, -60, 13, 3);
    ctx.fillStyle = '#ffd36a';
    ctx.beginPath();
    ctx.arc(-1, -64, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls.hat === 'kerchief') {
    ctx.fillStyle = '#e8d27a';
    ctx.beginPath();
    ctx.arc(0, -58, 8, Math.PI * 1.05, Math.PI * 1.95);
    ctx.lineTo(-9, -60);
    ctx.lineTo(-14, -52);
    ctx.lineTo(-7, -58);
    ctx.fill();
  } else if (cls.hat === 'wide') {
    ctx.fillStyle = '#5e3a5a';
    ctx.beginPath();
    ctx.ellipse(0, -61, 16, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -62, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1.5, -68, 3, 6);
    ctx.fillRect(-3, -66.5, 6, 3);
  } else if (cls.hat === 'goggles') {
    ctx.fillStyle = '#3a2a22';
    ctx.beginPath();
    ctx.arc(0, -58, 7.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c87a3a';
    ctx.fillRect(-8, -60, 16, 3);
    for (const gx of [-3, 4]) {
      ctx.fillStyle = '#5a3a22';
      ctx.beginPath();
      ctx.arc(gx, -60, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8fe6ff';
      ctx.beginPath();
      ctx.arc(gx, -60, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (cls.hat === 'greathelm') {
    ctx.fillStyle = twoTone(ctx, '#8d969f', -9, 9);
    rr(ctx, -9, -68, 18, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#1e2226';
    ctx.fillRect(-7, -61, 14, 2);
    ctx.fillStyle = '#d23d2c';
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.quadraticCurveTo(-10, -80, -14, -70);
    ctx.quadraticCurveTo(-6, -74, 0, -66);
    ctx.fill();
  } else if (cls.hat === 'mask') {
    ctx.fillStyle = '#3a2418';
    ctx.beginPath();
    ctx.arc(0, -58, 7.8, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#4c535b';
    rr(ctx, -2, -58, 10, 7, 2);
    ctx.fill();
    ctx.fillStyle = '#8d969f';
    ctx.beginPath();
    ctx.arc(7, -54, 2.6, 0, Math.PI * 2);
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
  drawGearFront(ctx, pose, tw);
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

/** Class gear carried on the back: the Plankwright's planks, the Stoker's bellows, the Mender's satchel. */
function drawGearBehind(ctx, gear) {
  if (gear === 'plank') {
    ctx.fillStyle = '#b68a52';
    ctx.save();
    ctx.rotate(-0.35);
    rr(ctx, -2, -76, 7, 52, 1.5);
    ctx.fill();
    ctx.fillStyle = '#9a7040';
    rr(ctx, 6, -72, 7, 48, 1.5);
    ctx.fill();
    ctx.restore();
  } else if (gear === 'satchel') {
    ctx.fillStyle = '#7a5230';
    rr(ctx, 4, -42, 14, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(9, -38, 4, 9);
    ctx.fillRect(6.5, -35.5, 9, 4);
  } else if (gear === 'bellows') {
    ctx.fillStyle = '#6a3a22';
    ctx.beginPath();
    ctx.moveTo(4, -50);
    ctx.lineTo(22, -40);
    ctx.lineTo(4, -28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3a2418';
    ctx.lineWidth = 1;
    for (const k of [0.3, 0.55, 0.8]) {
      ctx.beginPath();
      ctx.moveTo(4 + 18 * k, -50 + 10 * k);
      ctx.lineTo(4 + 18 * k, -28 - 12 * k);
      ctx.stroke();
    }
  }
}

/** Class gear held in front: pick, mallet, copper coil, tower shield, Stoker's nozzle. */
function drawGearFront(ctx, pose, tw) {
  if (pose === 'pick') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tw + 8, -30);
    ctx.lineTo(tw + 14, -56);
    ctx.stroke();
    ctx.strokeStyle = '#aab4bd';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(tw + 2, -52);
    ctx.quadraticCurveTo(tw + 14, -62, tw + 26, -52);
    ctx.stroke();
  } else if (pose === 'plank') {
    ctx.fillStyle = '#6f7a84';
    rr(ctx, tw + 6, -46, 12, 8, 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tw + 12, -38);
    ctx.lineTo(tw + 10, -24);
    ctx.stroke();
  } else if (pose === 'satchel') {
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tw + 4, -6);
    ctx.lineTo(tw + 4, -70);
    ctx.stroke();
    ctx.fillStyle = '#7be08a';
    ctx.beginPath();
    ctx.arc(tw + 4, -72, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose === 'coil') {
    ctx.strokeStyle = '#e09a52';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.ellipse(-tw - 6, -64 - i * 3.4, 5, 2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(160,240,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-tw - 6, -82);
    ctx.lineTo(-tw - 1, -88);
    ctx.lineTo(-tw - 7, -91);
    ctx.lineTo(-tw - 2, -97);
    ctx.stroke();
  } else if (pose === 'shield') {
    ctx.fillStyle = twoTone(ctx, '#7a5ab4', -tw - 18, -tw + 2);
    rr(ctx, -tw - 16, -56, 18, 40, 4);
    ctx.fill();
    ctx.strokeStyle = '#8d969f';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-tw - 16, -56, 18, 40);
    ctx.fillStyle = '#e0b45a';
    ctx.beginPath();
    ctx.arc(-tw - 7, -36, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (pose === 'bellows') {
    ctx.strokeStyle = '#4c535b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-tw - 8, -36);
    ctx.lineTo(-tw - 18, -38);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,140,60,0.85)';
    ctx.beginPath();
    ctx.moveTo(-tw - 18, -38);
    ctx.lineTo(-tw - 30, -44);
    ctx.lineTo(-tw - 28, -38);
    ctx.lineTo(-tw - 31, -33);
    ctx.closePath();
    ctx.fill();
  }
}

/** The escort battles' ore cart: a timber box heaped with ore on four iron wheels. */
function drawCart(ctx, s) {
  ctx.save();
  ctx.scale(s, s);
  ctx.fillStyle = '#3a4047';
  for (const wx of [-14, 12]) {
    ctx.beginPath();
    ctx.arc(wx, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d969f';
    ctx.beginPath();
    ctx.arc(wx, -6, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a4047';
  }
  ctx.fillStyle = twoTone(ctx, '#9a6a3c', -22, 22);
  rr(ctx, -22, -28, 44, 20, 3);
  ctx.fill();
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 1.5;
  for (const bx of [-8, 8]) {
    ctx.beginPath();
    ctx.moveTo(bx, -28);
    ctx.lineTo(bx, -8);
    ctx.stroke();
  }
  ctx.fillStyle = '#b07a3e';
  for (const [x, y, r] of [[-12, -30, 7], [0, -34, 9], [12, -30, 7]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillStyle = '#e0b45a';
  ctx.fillRect(-3, -38, 4, 3);
  ctx.fillRect(9, -34, 3, 3);
  ctx.restore();
}

/** Height in pixels of a unit's figure at scale 1 (for bars and bubbles above it). */
export function figureHeight(unit) {
  if (unit.cart) return 40;
  if (unit.side === 'crew') return 76;
  return foeFigureHeight(unit);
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
  if (unit.cart) drawCart(ctx, s);
  else if (unit.side === 'crew') drawCrew(ctx, unit, s, opts.carrying);
  else drawFoe(ctx, unit, s);
  ctx.restore();
}

/** Where a unit's HP bar block sits (status icons left, bar, number right), for drawing and label layout. */
export function hpBarRect(unit, sx, topY, opts = {}) {
  const icons = listStatuses(unit).slice(0, 3).length + (opts.iron ? 1 : 0) + (opts.done ? 1 : 0);
  const left = sx - 22 - icons * 12 - (icons ? 2 : 0);
  return { x: left - 2, y: topY - 16, w: sx + 22 + 22 - left + 2, h: 13 };
}

/**
 * The single HP bar of a unit, at a fixed offset above its head at (sx, topY): status icons and the
 * iron mark sit to its left, the number to its right. Returns its rect.
 */
export function drawHpBar(ctx, unit, sx, topY, opts = {}) {
  const w = 44;
  const h = 7;
  const x = sx - w / 2;
  const y = topY - 12;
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
  // Icons to the left of the bar, right to left: acted check, iron mark, statuses.
  let ix = x - 9;
  const cy = y + h / 2;
  if (opts.done) {
    ctx.fillStyle = 'rgba(20,14,12,0.9)';
    rr(ctx, ix - 6, cy - 6, 12, 12, 3);
    ctx.fill();
    ctx.strokeStyle = COLORS.creamDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ix - 3, cy);
    ctx.lineTo(ix - 0.5, cy + 3);
    ctx.lineTo(ix + 3.5, cy - 3);
    ctx.stroke();
    ix -= 12;
  }
  if (opts.iron) {
    ctx.fillStyle = COLORS.magnet;
    ctx.beginPath();
    ctx.arc(ix, cy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10304a';
    ctx.font = `bold 8px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Fe', ix, cy + 0.5);
    ix -= 12;
  }
  for (const s of listStatuses(unit).slice(0, 3)) {
    ctx.fillStyle = 'rgba(20,14,12,0.9)';
    rr(ctx, ix - 6, cy - 6, 12, 12, 3);
    ctx.fill();
    ctx.fillStyle = s.color;
    rr(ctx, ix - 4.5, cy - 4.5, 9, 9, 2);
    ctx.fill();
    ctx.fillStyle = '#17100c';
    ctx.font = `bold 8px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.glyph, ix, cy + 0.5);
    ix -= 12;
  }
  return hpBarRect(unit, sx, topY, opts);
}
