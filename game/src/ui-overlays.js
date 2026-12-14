// On-board overlays: range tints with crisp edges, predicted slide arrows, the forecast bubble, enemy intent marks and damage popups.
import { COLORS, FONT, FONT_NARROW, alpha } from './palette.js';

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export const TINTS = {
  move: { fill: alpha('#8fe6ff', 0.22), edge: '#8fe6ff' },
  path: { fill: alpha('#c8f4ff', 0.42), edge: '#ffffff' },
  reach: { fill: alpha('#ff8a6a', 0.1), edge: alpha('#ff8a6a', 0.55) },
  target: { fill: alpha('#ff8a6a', 0.25), edge: '#ff8a6a' },
  targetAlly: { fill: alpha('#7be08a', 0.25), edge: '#7be08a' },
  chosen: { fill: alpha('#ffd166', 0.38), edge: '#ffd166' },
  cursor: { fill: 'rgba(255,255,255,0.10)', edge: '#ffffff' },
  danger: { fill: alpha('#ff4d3a', 0.16), edge: alpha('#ff4d3a', 0.6) },
  goal: { fill: alpha('#ffd166', 0.2), edge: alpha('#ffd166', 0.85) },
};

/** A light tint and a 2 px edge on one top face (never a dark wash). */
export function tintTile(ctx, pts, tint) {
  const inset = pts.map((p, i) => {
    const c = { x: (pts[0].x + pts[2].x) / 2, y: (pts[1].y + pts[3].y) / 2 };
    return { x: c.x + (p.x - c.x) * 0.92, y: c.y + (p.y - c.y) * 0.92, i };
  });
  ctx.fillStyle = tint.fill;
  poly(ctx, inset);
  ctx.fill();
  ctx.strokeStyle = tint.edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/**
 * Predicted slide arrows: one bright arrow per slide, red-orange when it ends a unit. `heightAt`
 * gives a tile's height. The words for each ending are end chips, placed by render-battle.
 */
export function drawSlideArrows(ctx, proj, events, heightAt, time) {
  for (const ev of events) {
    if (!ev.path.length && ev.end !== 'crash' && ev.end !== 'wall' && ev.end !== 'ledge') continue;
    const lethal = ['pit', 'sink', 'forge', 'ko'].includes(ev.end);
    const pts = [ev.from, ...ev.path].map((p) => {
      const c = proj.center(p.x, p.y, heightAt(p.x, p.y) + 0.12);
      return { x: c.sx, y: c.sy };
    });
    if (pts.length === 1) {
      // A slide that cannot even start (blocked next to it): a short stub toward the block.
      const c = proj.center(ev.from.x + ev.dir.dx * 0.45, ev.from.y + ev.dir.dy * 0.45, heightAt(ev.from.x, ev.from.y) + 0.12);
      pts.push({ x: c.sx, y: c.sy });
    }
    const color = lethal ? '#ff4d2e' : ev.cause === 'repel' ? COLORS.repel : '#5fe8ff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(10,20,30,0.75)';
    ctx.lineWidth = 9;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.setLineDash([12, 6]);
    ctx.lineDashOffset = -time * 30;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);
    // arrowhead
    const a = pts[pts.length - 2];
    const b = pts[pts.length - 1];
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(10,20,30,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(b.x + Math.cos(ang) * 10, b.y + Math.sin(ang) * 10);
    ctx.lineTo(b.x + Math.cos(ang + 2.5) * 12, b.y + Math.sin(ang + 2.5) * 12);
    ctx.lineTo(b.x + Math.cos(ang - 2.5) * 12, b.y + Math.sin(ang - 2.5) * 12);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
}

/** Size of a slide-end chip ("[icon] RIVET HOUND KO · PIT"). */
export function endChipSize(ctx, label) {
  ctx.font = `bold 12px ${FONT_NARROW}`;
  return { w: Math.ceil(ctx.measureText(label).width) + 30, h: 20 };
}

/**
 * The chip that says how a slide ends, drawn at its own unit's last tile: a small figure of that
 * unit, then the words. `drawIcon(x, y)` paints the figure with its feet at (x, y).
 */
export function drawEndChip(ctx, rect, label, lethal, drawIcon) {
  ctx.fillStyle = lethal ? '#d8361f' : 'rgba(20,30,40,0.92)';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 5);
  ctx.fill();
  ctx.strokeStyle = lethal ? '#ffd0c0' : 'rgba(160,220,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(rect.x + 11, rect.y + rect.h / 2, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.clip();
  drawIcon(rect.x + 11, rect.y + rect.h / 2 + 7);
  ctx.restore();
  ctx.font = `bold 12px ${FONT_NARROW}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + 23, rect.y + rect.h / 2 + 0.5);
}

/** Size of the forecast bubble for its two lines. */
export function bubbleSize(ctx, main, then) {
  ctx.font = `bold 22px ${FONT}`;
  const w1 = ctx.measureText(main).width;
  ctx.font = `bold 13px ${FONT_NARROW}`;
  const w2 = then ? ctx.measureText(then).width : 0;
  return { w: Math.ceil(Math.max(w1, w2) + 22), h: then ? 50 : 32 };
}

/** The forecast bubble in `box`, its tail pointing at the target's head at `tip`: "-4 · 85%" and the consequence. */
export function drawForecastBubble(ctx, box, tip, main, then) {
  const { x: bx, y: by, w, h } = box;
  const tx = Math.max(bx + 14, Math.min(bx + w - 14, tip.x));
  ctx.fillStyle = 'rgba(255,248,232,0.97)';
  ctx.strokeStyle = '#3a2618';
  ctx.lineWidth = 2;
  rr(ctx, bx, by, w, h, 8);
  ctx.fill();
  ctx.stroke();
  // tail
  ctx.beginPath();
  ctx.moveTo(tx - 7, by + h - 1);
  ctx.lineTo(tip.x, Math.max(by + h + 6, tip.y));
  ctx.lineTo(tx + 7, by + h - 1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tx - 7, by + h);
  ctx.lineTo(tip.x, Math.max(by + h + 6, tip.y));
  ctx.lineTo(tx + 7, by + h);
  ctx.stroke();
  const cx = bx + w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#b8321c';
  ctx.fillText(main, cx, by + 17);
  if (then) {
    ctx.font = `bold 13px ${FONT_NARROW}`;
    ctx.fillStyle = /PIT|WATER|FORGE|KO/.test(then) ? '#c2261a' : '#1f5f8a';
    ctx.fillText(then, cx, by + 38);
  }
}

/** Size of an intent badge. */
export function intentBadgeSize(ctx, dmg) {
  ctx.font = `bold 13px ${FONT}`;
  return { w: Math.ceil(ctx.measureText(`-${dmg}`).width) + 22, h: 18 };
}

/** A red intent badge in `rect` on a crew member an Ironbound will strike: "-4". */
export function drawIntentBadge(ctx, rect, dmg, lethal) {
  const { x, y, w, h } = rect;
  ctx.fillStyle = lethal ? '#ff3b2a' : '#a8281c';
  rr(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,200,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // fang glyph
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 4);
  ctx.lineTo(x + 14, y + 4);
  ctx.lineTo(x + 10, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`-${dmg}`, x + 16, y + h / 2 + 0.5);
}

/** A dashed line from a foe's planned spot to its target, and a ring where it will stand. */
export function drawIntentLine(ctx, from, to, ring) {
  ctx.strokeStyle = 'rgba(255,90,60,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 30, to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  if (ring) {
    ctx.strokeStyle = 'rgba(255,90,60,0.9)';
    ctx.beginPath();
    ctx.ellipse(ring.x, ring.y, ring.rx, ring.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Size of a floating word or number (with its optional reason line beneath). */
export function popupSize(ctx, p) {
  ctx.font = `bold ${p.size ?? 22}px ${FONT}`;
  let w = ctx.measureText(p.text).width;
  if (p.sub) {
    ctx.font = `bold 12px ${FONT_NARROW}`;
    w = Math.max(w, ctx.measureText(p.sub).width);
  }
  return { w: Math.ceil(w) + 8, h: (p.size ?? 22) + (p.sub ? 16 : 0) };
}

/** One floating number or word in `rect` (damage, MISS and why, a status), fading out at the end of its life. */
export function drawPopup(ctx, p, rect, now) {
  const age = now - p.born;
  const k = age / p.life;
  ctx.globalAlpha = k > 0.8 ? Math.max(0, (1 - k) / 0.2) : 1;
  const cx = rect.x + rect.w / 2;
  const size = p.size ?? 22;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(20,10,5,0.9)';
  ctx.strokeText(p.text, cx, rect.y + size / 2);
  ctx.fillStyle = p.color;
  ctx.fillText(p.text, cx, rect.y + size / 2);
  if (p.sub) {
    ctx.font = `bold 12px ${FONT_NARROW}`;
    ctx.lineWidth = 4;
    ctx.strokeText(p.sub, cx, rect.y + size + 7);
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(p.sub, cx, rect.y + size + 7);
  }
  ctx.globalAlpha = 1;
}

/** A path preview: dots along the steps the selected unit would walk. */
export function drawPathDots(ctx, points) {
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(20,30,40,0.7)';
  ctx.lineWidth = 2;
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  }
}
