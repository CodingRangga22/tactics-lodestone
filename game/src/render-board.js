// Draws the golden-hour scene and the terraced diorama board: lit tops, shaded sides, ambient occlusion, terrain, pylons, back to front.
import { TERRAIN } from './board-terrain.js';
import { diamond, drawOrder } from './iso-projection.js';
import { activeMagnets, allMagnets } from './magnet-field.js';
import { COLORS, TERRAIN_TOP, alpha, mix, shade, tileHash } from './palette.js';

// ---------------------------------------------------------------- the scene behind the board

let sceneCache = null;

/** Sky with a low sun, far cliffs and dock cranes, and the sea with sun streaks. Cached per size and theme. */
export function drawScene(ctx, width, height, theme = 'quarry') {
  const keyName = `${width}x${height}:${theme}`;
  if (!sceneCache || sceneCache.key !== keyName) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    paintScene(c.getContext('2d'), width, height, theme);
    sceneCache = { key: keyName, canvas: c };
  }
  ctx.drawImage(sceneCache.canvas, 0, 0);
}

const THEMES = {
  quarry: { skyTop: '#33506e', skyMid: '#d98f5a', skyLow: '#ffd38c', sea: '#2e8a8c', seaDeep: '#174a57', ridge: '#8c6f7e', ridge2: '#b0846f' },
  docks: { skyTop: '#2c4466', skyMid: '#c9805f', skyLow: '#ffc583', sea: '#2a7f8a', seaDeep: '#133f50', ridge: '#7d6a86', ridge2: '#a98073' },
};

function paintScene(g, w, h, themeName) {
  const th = THEMES[themeName] ?? THEMES.quarry;
  const horizon = h * 0.40;
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, th.skyTop);
  sky.addColorStop(0.62, th.skyMid);
  sky.addColorStop(1, th.skyLow);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, horizon + 2);

  // The low sun, west, with its haze.
  const sunX = w * 0.16;
  const sunY = horizon - 34;
  const haze = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, 360);
  haze.addColorStop(0, 'rgba(255,240,190,0.85)');
  haze.addColorStop(0.18, 'rgba(255,200,120,0.45)');
  haze.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = haze;
  g.fillRect(0, 0, w, horizon + 40);
  g.fillStyle = '#fff4d6';
  g.beginPath();
  g.arc(sunX, sunY, 30, 0, Math.PI * 2);
  g.fill();

  // Thin warm clouds.
  g.fillStyle = 'rgba(255,214,170,0.35)';
  for (let i = 0; i < 7; i += 1) {
    const cx = (i * 211 + 90) % w;
    const cy = 50 + ((i * 53) % 90);
    g.beginPath();
    g.ellipse(cx, cy, 90 + (i % 3) * 40, 6 + (i % 2) * 3, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Far cliffs: two hazy ridges of quarried terraces.
  ridge(g, w, horizon, 70, th.ridge2, 0.55, 3);
  ridge(g, w, horizon, 40, th.ridge, 0.8, 7);

  // Dock cranes on the right horizon.
  g.strokeStyle = 'rgba(70,52,66,0.75)';
  g.fillStyle = 'rgba(70,52,66,0.75)';
  for (const [x, s] of [[w * 0.8, 1], [w * 0.9, 0.8], [w * 0.66, 0.6]]) crane(g, x, horizon - 2, s);

  // The sea.
  const sea = g.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, mix(th.sea, th.skyLow, 0.35));
  sea.addColorStop(0.25, th.sea);
  sea.addColorStop(1, th.seaDeep);
  g.fillStyle = sea;
  g.fillRect(0, horizon, w, h - horizon);

  // Sun streaks on the water.
  for (let i = 0; i < 70; i += 1) {
    const y = horizon + 4 + Math.pow(i / 70, 1.6) * (h - horizon);
    const spread = 30 + (y - horizon) * 0.55;
    const x = sunX + (tileHash(i, 3) - 0.5) * spread * 2;
    const len = 10 + tileHash(i, 7) * 40;
    g.strokeStyle = `rgba(255,222,160,${0.5 * (1 - i / 80)})`;
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x - len / 2, y);
    g.lineTo(x + len / 2, y);
    g.stroke();
  }
  // Long soft swell lines.
  g.strokeStyle = 'rgba(190,240,235,0.10)';
  g.lineWidth = 1;
  for (let i = 0; i < 26; i += 1) {
    const y = horizon + 10 + i * ((h - horizon) / 26);
    g.beginPath();
    for (let x = 0; x <= w; x += 20) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 2);
    g.stroke();
  }
}

function ridge(g, w, horizon, height, color, opacity, salt) {
  g.fillStyle = color;
  g.globalAlpha = opacity;
  g.beginPath();
  g.moveTo(0, horizon);
  let y = horizon - height * 0.6;
  for (let x = 0; x <= w + 40; x += 40) {
    const step = tileHash(x, salt) > 0.5 ? -1 : 1;
    y = Math.max(horizon - height, Math.min(horizon - height * 0.25, y + step * 9));
    g.lineTo(x, y);
    g.lineTo(x + 18, y);
  }
  g.lineTo(w, horizon);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
}

function crane(g, x, base, s) {
  g.lineWidth = 2 * s;
  g.beginPath();
  g.moveTo(x, base);
  g.lineTo(x, base - 90 * s);
  g.lineTo(x - 70 * s, base - 80 * s);
  g.moveTo(x, base - 90 * s);
  g.lineTo(x + 30 * s, base - 84 * s);
  g.moveTo(x - 60 * s, base - 81 * s);
  g.lineTo(x - 60 * s, base - 50 * s);
  g.stroke();
  for (let i = 0; i < 6; i += 1) {
    g.beginPath();
    g.moveTo(x - 4 * s, base - i * 15 * s);
    g.lineTo(x + 4 * s, base - (i + 1) * 15 * s);
    g.stroke();
  }
  g.fillRect(x - 64 * s, base - 50 * s, 8 * s, 6 * s);
}

// ---------------------------------------------------------------- the diorama board

function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

const ROCK = '#b9814a';
const ROCK_DARK = '#8b5a33';

/** The two visible side faces of a tile column, from its top (z) down to the island's base. */
function drawColumn(ctx, proj, x, y, z, top, frontLeft, frontRight) {
  const t = diamond(proj, x, y, z);
  const b = diamond(proj, x, y, proj.baseZ);
  const lip = Math.min(proj.hz * 0.35, 6);
  // Left face (catches the low western sun).
  if (frontLeft) {
    const face = [t[3], t[2], b[2], b[3]];
    const grad = ctx.createLinearGradient(0, t[2].y, 0, b[2].y);
    grad.addColorStop(0, shade(top, 0.86));
    grad.addColorStop(Math.min(0.99, lip / Math.max(1, b[2].y - t[2].y)), shade(top, 0.8));
    grad.addColorStop(Math.min(1, (lip + 1) / Math.max(1, b[2].y - t[2].y)), shade(ROCK, 0.98));
    grad.addColorStop(1, shade(ROCK_DARK, 0.78));
    ctx.fillStyle = grad;
    poly(ctx, face);
    ctx.fill();
  }
  if (frontRight) {
    const face = [t[2], t[1], b[1], b[2]];
    const grad = ctx.createLinearGradient(0, t[2].y, 0, b[2].y);
    grad.addColorStop(0, shade(top, 0.62));
    grad.addColorStop(Math.min(0.99, lip / Math.max(1, b[2].y - t[2].y)), shade(top, 0.58));
    grad.addColorStop(Math.min(1, (lip + 1) / Math.max(1, b[2].y - t[2].y)), shade(ROCK, 0.66));
    grad.addColorStop(1, shade(ROCK_DARK, 0.5));
    ctx.fillStyle = grad;
    poly(ctx, face);
    ctx.fill();
  }
  // Strata lines across the exposed rock.
  const levels = Math.floor(z - proj.baseZ);
  ctx.strokeStyle = 'rgba(70,40,20,0.22)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= levels; i += 1) {
    const zz = z - i + 0.05;
    if (zz <= proj.baseZ) break;
    const s = diamond(proj, x, y, zz);
    ctx.beginPath();
    if (frontLeft) {
      ctx.moveTo(s[3].x, s[3].y);
      ctx.lineTo(s[2].x, s[2].y);
    } else ctx.moveTo(s[2].x, s[2].y);
    if (frontRight) ctx.lineTo(s[1].x, s[1].y);
    ctx.stroke();
  }
  // Crisp rim where the top meets the faces (rim light on the sun side).
  ctx.strokeStyle = 'rgba(255,236,200,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(t[3].x, t[3].y);
  ctx.lineTo(t[2].x, t[2].y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,35,20,0.35)';
  ctx.beginPath();
  ctx.moveTo(t[2].x, t[2].y);
  ctx.lineTo(t[1].x, t[1].y);
  ctx.stroke();
}

/** Top face with its terrain look, lit from the west, with occlusion where a neighbour stands taller. */
function drawTop(ctx, proj, state, x, y, z, kind, time) {
  const pts = diamond(proj, x, y, z);
  const top = TERRAIN_TOP[kind];
  const grad = ctx.createLinearGradient(pts[3].x, pts[0].y, pts[1].x, pts[2].y);
  grad.addColorStop(0, shade(top, 1.08));
  grad.addColorStop(1, shade(top, 0.92));
  ctx.fillStyle = grad;
  poly(ctx, pts);
  ctx.fill();
  const c = proj.center(x, y, z);
  const tw = proj.tw;
  const th = proj.th;

  if (kind === 'stone' || kind === 'moss' || kind === 'spikes' || kind === 'rubble' || kind === 'crate' || kind === 'pylon' || kind === 'sand') {
    // Speckles and a seam or two: dressed quarry stone.
    for (let i = 0; i < 7; i += 1) {
      const u = tileHash(x, y, i) - 0.5;
      const v = tileHash(x, y, i + 9) - 0.5;
      const px = c.sx + (u - v) * tw * 0.42;
      const py = c.sy + (u + v) * th * 0.42;
      ctx.fillStyle = i % 2 ? 'rgba(120,70,30,0.18)' : 'rgba(255,240,210,0.22)';
      ctx.fillRect(px, py, 2, 1.5);
    }
    if (kind !== 'sand' && tileHash(x, y, 31) > 0.45) {
      ctx.strokeStyle = 'rgba(110,62,28,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c.sx - tw * 0.18, c.sy - th * 0.1);
      ctx.lineTo(c.sx + tw * 0.05, c.sy + th * 0.02);
      ctx.lineTo(c.sx + tw * 0.2, c.sy - th * 0.12);
      ctx.stroke();
    }
  }
  if (kind === 'moss') {
    ctx.fillStyle = 'rgba(96,140,58,0.75)';
    for (let i = 0; i < 4; i += 1) {
      const u = tileHash(x, y, i + 40) - 0.5;
      const v = tileHash(x, y, i + 50) - 0.5;
      ctx.beginPath();
      ctx.ellipse(c.sx + (u - v) * tw * 0.35, c.sy + (u + v) * th * 0.35, tw * 0.12, th * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (kind === 'sand') {
    ctx.strokeStyle = 'rgba(170,120,60,0.35)';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(c.sx - tw * 0.25, c.sy + i * th * 0.22);
      ctx.quadraticCurveTo(c.sx, c.sy + i * th * 0.22 - 4, c.sx + tw * 0.25, c.sy + i * th * 0.22);
      ctx.stroke();
    }
  }
  if (kind === 'shallow' || kind === 'deep') {
    const deep = kind === 'deep';
    const water = ctx.createLinearGradient(0, pts[0].y, 0, pts[2].y);
    water.addColorStop(0, deep ? '#2b8d96' : '#7fd6cc');
    water.addColorStop(1, deep ? '#155462' : '#3e9f9c');
    ctx.fillStyle = water;
    poly(ctx, diamond(proj, x, y, z - 0.12));
    ctx.fill();
    ctx.strokeStyle = deep ? 'rgba(200,250,255,0.35)' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    const phase = time * 0.8 + tileHash(x, y, 2) * 6;
    for (let i = 0; i < 2; i += 1) {
      const ox = Math.sin(phase + i * 2) * tw * 0.08;
      ctx.beginPath();
      ctx.moveTo(c.sx - tw * 0.18 + ox, c.sy - th * 0.12 + i * th * 0.25);
      ctx.lineTo(c.sx + tw * 0.02 + ox, c.sy - th * 0.12 + i * th * 0.25);
      ctx.stroke();
    }
    if (deep) {
      ctx.fillStyle = 'rgba(255,215,150,0.25)';
      ctx.fillRect(c.sx + tw * 0.08, c.sy + th * 0.05, tw * 0.12, 1.5);
    }
  }
  if (kind === 'plank') {
    ctx.save();
    poly(ctx, pts);
    ctx.clip();
    ctx.fillStyle = '#2a1a10';
    ctx.fill();
    for (let i = -3; i <= 3; i += 1) {
      const a = proj.center(x + i * 0.14, y - 0.5, z);
      const b2 = proj.center(x + i * 0.14, y + 0.5, z);
      ctx.strokeStyle = i % 2 ? '#c0884c' : '#a9733f';
      ctx.lineWidth = tw * 0.11;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b2.sx, b2.sy);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (kind === 'pit') {
    const inner = diamond(proj, x, y, z).map((p) => ({ x: c.sx + (p.x - c.sx) * 0.8, y: c.sy + (p.y - c.sy) * 0.8 }));
    const hole = ctx.createLinearGradient(0, inner[0].y, 0, inner[2].y);
    hole.addColorStop(0, '#6a4426');
    hole.addColorStop(0.35, '#26160c');
    hole.addColorStop(1, '#070403');
    ctx.fillStyle = hole;
    poly(ctx, inner);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,190,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(inner[3].x, inner[3].y);
    ctx.lineTo(inner[2].x, inner[2].y);
    ctx.lineTo(inner[1].x, inner[1].y);
    ctx.stroke();
  }
  if (kind === 'forge') {
    const glow = ctx.createRadialGradient(c.sx, c.sy, 2, c.sx, c.sy, tw * 0.5);
    const pulse = 0.75 + Math.sin(time * 3 + x) * 0.12;
    glow.addColorStop(0, `rgba(255,190,90,${pulse})`);
    glow.addColorStop(0.5, 'rgba(255,110,40,0.55)');
    glow.addColorStop(1, 'rgba(120,30,10,0.1)');
    ctx.fillStyle = glow;
    poly(ctx, pts);
    ctx.fill();
    ctx.strokeStyle = '#2a1712';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      const u = tileHash(x, y, i + 60) - 0.5;
      const v = tileHash(x, y, i + 70) - 0.5;
      ctx.beginPath();
      ctx.ellipse(c.sx + (u - v) * tw * 0.3, c.sy + (u + v) * th * 0.3, tw * 0.1, th * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Ambient occlusion along back edges under a taller neighbour.
  const occlude = (nx, ny, a, b) => {
    const nt = state.tiles[ny * state.w + nx];
    if (!nt || nt.h <= z) return;
    const g = ctx.createLinearGradient(
      (pts[a].x + pts[b].x) / 2,
      (pts[a].y + pts[b].y) / 2,
      c.sx,
      c.sy,
    );
    g.addColorStop(0, 'rgba(40,20,10,0.42)');
    g.addColorStop(1, 'rgba(40,20,10,0)');
    ctx.fillStyle = g;
    poly(ctx, pts);
    ctx.fill();
  };
  if (x > 0) occlude(x - 1, y, 3, 0);
  if (y > 0) occlude(x, y - 1, 0, 1);
  // A faint grid edge so every tile reads.
  ctx.strokeStyle = 'rgba(80,45,20,0.28)';
  ctx.lineWidth = 1;
  poly(ctx, pts);
  ctx.stroke();
}

/** A raised obstacle on a tile: rubble boulders or an ore crate. */
function drawObstacle(ctx, proj, x, y, z, kind) {
  const c = proj.center(x, y, z);
  const tw = proj.tw;
  if (kind === 'rubble') {
    const rocks = [
      [-0.16, 0.02, 0.2],
      [0.14, 0.04, 0.17],
      [0, 0.12, 0.22],
      [-0.02, -0.1, 0.15],
    ];
    for (const [ox, oy, r] of rocks) {
      const rx = c.sx + ox * tw;
      const ry = c.sy + oy * tw * 0.5;
      const rr = r * tw;
      ctx.fillStyle = 'rgba(50,25,10,0.3)';
      ctx.beginPath();
      ctx.ellipse(rx, ry + rr * 0.2, rr, rr * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      const g = ctx.createLinearGradient(rx - rr, ry - rr, rx + rr, ry + rr * 0.3);
      g.addColorStop(0, '#e7c08a');
      g.addColorStop(0.55, '#b88552');
      g.addColorStop(1, '#7c5230');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rx - rr, ry);
      ctx.lineTo(rx - rr * 0.6, ry - rr * 0.8);
      ctx.lineTo(rx + rr * 0.3, ry - rr * 0.95);
      ctx.lineTo(rx + rr, ry - rr * 0.2);
      ctx.lineTo(rx + rr * 0.7, ry + rr * 0.3);
      ctx.lineTo(rx - rr * 0.5, ry + rr * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,235,200,0.5)';
      ctx.beginPath();
      ctx.moveTo(rx - rr, ry);
      ctx.lineTo(rx - rr * 0.6, ry - rr * 0.8);
      ctx.lineTo(rx + rr * 0.3, ry - rr * 0.95);
      ctx.stroke();
    }
  }
  if (kind === 'crate') {
    const s = 0.3;
    const hgt = 0.62;
    const top = [
      proj.center(x - s, y - s, z + hgt),
      proj.center(x + s, y - s, z + hgt),
      proj.center(x + s, y + s, z + hgt),
      proj.center(x - s, y + s, z + hgt),
    ].map((p) => ({ x: p.sx, y: p.sy }));
    const bot = [
      proj.center(x + s, y - s, z),
      proj.center(x + s, y + s, z),
      proj.center(x - s, y + s, z),
    ].map((p) => ({ x: p.sx, y: p.sy }));
    ctx.fillStyle = '#a36d3a';
    poly(ctx, [top[3], top[2], bot[1], bot[2]]);
    ctx.fill();
    ctx.fillStyle = '#7a4c27';
    poly(ctx, [top[2], top[1], bot[0], bot[1]]);
    ctx.fill();
    ctx.fillStyle = '#c99256';
    poly(ctx, top);
    ctx.fill();
    ctx.fillStyle = '#5a6670';
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.arc((top[0].x + top[2].x) / 2 + (i - 1.5) * 5, (top[0].y + top[2].y) / 2 - 2 + (i % 2) * 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = COLORS.copper;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo((top[3].x + bot[2].x) / 2, (top[3].y + bot[2].y) / 2);
    ctx.lineTo((top[2].x + bot[1].x) / 2, (top[2].y + bot[1].y) / 2);
    ctx.lineTo((top[1].x + bot[0].x) / 2, (top[1].y + bot[0].y) / 2);
    ctx.stroke();
  }
  if (kind === 'spikes') {
    for (const [ox, oy] of [[-0.15, -0.05], [0.12, -0.08], [0, 0.1], [-0.22, 0.14], [0.2, 0.12]]) {
      const bx = c.sx + ox * tw;
      const by = c.sy + oy * tw * 0.5;
      ctx.fillStyle = '#3d434a';
      ctx.beginPath();
      ctx.moveTo(bx - 4, by);
      ctx.lineTo(bx, by - 15);
      ctx.lineTo(bx + 4, by);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c3ccd4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx - 3, by);
      ctx.lineTo(bx, by - 15);
      ctx.stroke();
    }
  }
}

/** A copper pylon (or the planted Lodestone) with its coloured glow: blue pulls, pink repels, grey is off. */
export function drawMagnet(ctx, proj, m, z, time) {
  const c = proj.center(m.x, m.y, z);
  const tw = proj.tw;
  const color = !m.active ? '#7d8790' : m.polarity < 0 ? COLORS.repel : COLORS.magnet;
  if (m.kind === 'pylon') {
    const height = tw * 1.25;
    ctx.fillStyle = 'rgba(40,20,10,0.35)';
    ctx.beginPath();
    ctx.ellipse(c.sx, c.sy, tw * 0.28, tw * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
    // plinth
    ctx.fillStyle = '#9b7a5a';
    ctx.fillRect(c.sx - tw * 0.18, c.sy - tw * 0.14, tw * 0.36, tw * 0.14);
    ctx.fillStyle = '#c8a27a';
    ctx.beginPath();
    ctx.ellipse(c.sx, c.sy - tw * 0.14, tw * 0.18, tw * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    // copper mast
    const mast = ctx.createLinearGradient(c.sx - tw * 0.07, 0, c.sx + tw * 0.07, 0);
    mast.addColorStop(0, '#f2a865');
    mast.addColorStop(0.5, '#c46d2c');
    mast.addColorStop(1, '#7a3d18');
    ctx.fillStyle = mast;
    ctx.fillRect(c.sx - tw * 0.065, c.sy - height, tw * 0.13, height - tw * 0.14);
    // coils
    for (let i = 0; i < 4; i += 1) {
      const cy = c.sy - tw * 0.32 - i * tw * 0.17;
      ctx.strokeStyle = i % 2 ? '#e39352' : '#a85a26';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(c.sx, cy, tw * 0.15, tw * 0.05, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // the orb
    const oy = c.sy - height - tw * 0.06;
    if (m.active) {
      const glow = ctx.createRadialGradient(c.sx, oy, 2, c.sx, oy, tw * 0.6);
      glow.addColorStop(0, alpha(color.startsWith('#') ? color : '#63d4ff', 0.9));
      glow.addColorStop(0.35, alpha(color.startsWith('#') ? color : '#63d4ff', 0.35));
      glow.addColorStop(1, 'rgba(99,212,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.sx, oy, tw * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(c.sx, oy, tw * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(c.sx - tw * 0.04, oy - tw * 0.04, tw * 0.035, 0, Math.PI * 2);
    ctx.fill();
    if (m.active) {
      // little sparks climbing the coils
      ctx.strokeStyle = alpha('#bff0ff', 0.8);
      ctx.lineWidth = 1.5;
      const k = (time * 2) % 1;
      ctx.beginPath();
      ctx.moveTo(c.sx - tw * 0.15, c.sy - tw * 0.3 - k * tw * 0.5);
      ctx.lineTo(c.sx - tw * 0.05, c.sy - tw * 0.38 - k * tw * 0.5);
      ctx.lineTo(c.sx - tw * 0.12, c.sy - tw * 0.44 - k * tw * 0.5);
      ctx.stroke();
    }
    return;
  }
  // The portable Lodestone, set down: an iron horseshoe on a stone with copper tips.
  ctx.fillStyle = 'rgba(40,20,10,0.35)';
  ctx.beginPath();
  ctx.ellipse(c.sx, c.sy, tw * 0.25, tw * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  if (m.active) {
    const glow = ctx.createRadialGradient(c.sx, c.sy - tw * 0.3, 2, c.sx, c.sy - tw * 0.3, tw * 0.7);
    glow.addColorStop(0, alpha(m.polarity < 0 ? COLORS.repel : COLORS.magnet, 0.7));
    glow.addColorStop(1, 'rgba(99,212,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.sx, c.sy - tw * 0.3, tw * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  drawHorseshoe(ctx, c.sx, c.sy - tw * 0.08, tw * 0.5, m.polarity < 0);
}

/** The Lodestone's horseshoe shape (shared with the carrier's back and the UI). */
export function drawHorseshoe(ctx, x, y, size, flipped) {
  const r = size * 0.42;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#3a4048';
  ctx.lineWidth = size * 0.26;
  ctx.beginPath();
  ctx.arc(x, y - r, r, Math.PI, 0, true);
  ctx.stroke();
  ctx.strokeStyle = '#6c7782';
  ctx.lineWidth = size * 0.1;
  ctx.beginPath();
  ctx.arc(x, y - r, r + size * 0.05, Math.PI * 1.05, Math.PI * 1.6, false);
  ctx.stroke();
  // pole tips: copper and magnet-blue
  ctx.fillStyle = flipped ? COLORS.repel : COLORS.magnet;
  ctx.fillRect(x - r - size * 0.13, y - r, size * 0.26, size * 0.24);
  ctx.fillStyle = COLORS.copper;
  ctx.fillRect(x + r - size * 0.13, y - r, size * 0.26, size * 0.24);
}

/** The soft blue field: rings around every live magnet at the 3, 6 and 9 tile bands. */
export function drawFieldArcs(ctx, proj, state, time) {
  for (const m of activeMagnets(state)) {
    const z = state.tiles[m.y * state.w + m.x].h;
    const c = proj.center(m.x, m.y, z);
    const color = m.polarity < 0 ? COLORS.repel : COLORS.magnet;
    const inner = ctx.createRadialGradient(c.sx, c.sy, 4, c.sx, c.sy, proj.tw * 2.2);
    inner.addColorStop(0, alpha(color, 0.22));
    inner.addColorStop(1, alpha(color, 0));
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.ellipse(c.sx, c.sy, proj.tw * 2.2, proj.th * 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    for (const [i, r] of [3, 6, 9].entries()) {
      ctx.strokeStyle = alpha(color, 0.5 - i * 0.13);
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = (m.polarity < 0 ? 1 : -1) * time * 14;
      ctx.beginPath();
      ctx.ellipse(c.sx, c.sy, (r * proj.tw) / 2 * 0.95, (r * proj.th) / 2 * 0.95, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}

/**
 * The whole board, back to front. hooks.tileOverlay(x, y, pts) paints range tints on a top face;
 * hooks.onTile(x, y, z) draws whatever stands on the tile (figures), after the tile and its objects.
 */
export function drawBoard(ctx, state, proj, hooks, time) {
  // Island shadow on the water.
  const left = proj.center(0, state.h - 1, proj.baseZ);
  const right = proj.center(state.w - 1, 0, proj.baseZ);
  const bottom = proj.center(state.w - 1, state.h - 1, proj.baseZ);
  const cx = (left.sx + right.sx) / 2 + 24;
  const cy = bottom.sy - proj.th * 2.2;
  const rx = (right.sx - left.sx) / 2 + 30;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, (proj.th * 3) / rx);
  const shadow = ctx.createRadialGradient(0, 0, rx * 0.3, 0, 0, rx);
  shadow.addColorStop(0, 'rgba(8,28,38,0.42)');
  shadow.addColorStop(1, 'rgba(8,28,38,0)');
  ctx.fillStyle = shadow;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Foam where the island's foot meets the sea.
  ctx.strokeStyle = 'rgba(230,250,245,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left.sx - proj.tw / 2 - 5, left.sy + 3);
  ctx.lineTo(bottom.sx, bottom.sy + proj.th / 2 + 5);
  ctx.lineTo(right.sx + proj.tw / 2 + 5, right.sy + 3);
  ctx.stroke();

  const magnets = allMagnets(state);
  for (const { x, y } of drawOrder(state.w, state.h)) {
    const tile = state.tiles[y * state.w + x];
    const z = tile.h;
    const top = TERRAIN_TOP[tile.t];
    const front = (nx, ny) => {
      if (nx >= state.w || ny >= state.h) return true;
      return state.tiles[ny * state.w + nx].h < z;
    };
    drawColumn(ctx, proj, x, y, z, top, front(x, y + 1), front(x + 1, y));
    drawTop(ctx, proj, state, x, y, z, tile.t, time);
    if (hooks.tileOverlay) hooks.tileOverlay(x, y, diamond(proj, x, y, z));
    if (TERRAIN[tile.t].slide === 'block' || tile.t === 'spikes') drawObstacle(ctx, proj, x, y, z, tile.t);
    for (const m of magnets) if (m.x === x && m.y === y) drawMagnet(ctx, proj, m, z, time);
    if (hooks.onTile) hooks.onTile(x, y, z);
  }
}
