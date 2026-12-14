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
 * gives a tile's height; `labelOf(event)` gives the short end label ("PIT", "CRASH").
 */
export function drawSlideArrows(ctx, proj, events, heightAt, labelOf, time) {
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
    const label = labelOf(ev);
    if (label) {
      ctx.font = `bold 12px ${FONT_NARROW}`;
      const w = ctx.measureText(label).width + 10;
      const lx = b.x + Math.cos(ang) * 18 - w / 2;
      const ly = b.y + Math.sin(ang) * 18 + 6;
      ctx.fillStyle = lethal ? '#ff4d2e' : 'rgba(20,30,40,0.9)';
      rr(ctx, lx, ly, w, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lx + w / 2, ly + 8.5);
    }
  }
}

/** The forecast bubble over a target: big "-4 · 85%" and the consequence line beneath. */
export function drawForecastBubble(ctx, x, y, main, then) {
  ctx.font = `bold 22px ${FONT}`;
  const w1 = ctx.measureText(main).width;
  ctx.font = `bold 13px ${FONT_NARROW}`;
  const w2 = then ? ctx.measureText(then).width : 0;
  const w = Math.max(w1, w2) + 22;
  const h = then ? 50 : 32;
  const bx = Math.round(x - w / 2);
  const by = Math.round(y - h - 10);
  ctx.fillStyle = 'rgba(255,248,232,0.97)';
  ctx.strokeStyle = '#3a2618';
  ctx.lineWidth = 2;
  rr(ctx, bx, by, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 8, by + h);
  ctx.lineTo(x, by + h + 9);
  ctx.lineTo(x + 8, by + h);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,248,232,0.97)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 8, by + h);
  ctx.lineTo(x, by + h + 9);
  ctx.lineTo(x + 8, by + h);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#b8321c';
  ctx.fillText(main, x, by + 17);
  if (then) {
    ctx.font = `bold 13px ${FONT_NARROW}`;
    ctx.fillStyle = /PIT|WATER|FORGE|KO/.test(then) ? '#c2261a' : '#1f5f8a';
    ctx.fillText(then, x, by + 38);
  }
  return { x: bx, y: by, w, h };
}

/** A red intent badge on a crew member an Ironbound will strike: "-4". */
export function drawIntentBadge(ctx, x, y, dmg, lethal) {
  const label = `-${dmg}`;
  ctx.font = `bold 13px ${FONT}`;
  const w = ctx.measureText(label).width + 22;
  ctx.fillStyle = lethal ? '#ff3b2a' : '#a8281c';
  rr(ctx, x - w / 2, y - 9, w, 18, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,200,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // fang glyph
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 6, y - 5);
  ctx.lineTo(x - w / 2 + 14, y - 5);
  ctx.lineTo(x - w / 2 + 10, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x - w / 2 + 16, y + 0.5);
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

/** Floating numbers and words: damage, MISS with its reason, KO, PULLED. */
export function drawPopups(ctx, popups, now) {
  for (const p of popups) {
    const age = now - p.born;
    if (age < 0 || age > p.life) continue;
    const k = age / p.life;
    const y = p.y - 16 - k * 26;
    ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${p.size ?? 22}px ${FONT}`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(20,10,5,0.9)';
    ctx.strokeText(p.text, p.x, y);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, y);
    if (p.sub) {
      ctx.font = `bold 12px ${FONT_NARROW}`;
      ctx.lineWidth = 4;
      ctx.strokeText(p.sub, p.x, y + 18);
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(p.sub, p.x, y + 18);
    }
    ctx.globalAlpha = 1;
  }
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
