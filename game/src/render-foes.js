// Draws the Ironbound in code: seven iron body plans (hound, crawler, golem, knight, raider, drone, walker), their variants and the bosses.
import { ENEMIES } from './enemies.js';
import { shade } from './palette.js';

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


function drawRaider(ctx, s, look) {
  ctx.save();
  ctx.scale(s, s);
  const coat = look === 'gunner' ? '#5b4a3a' : '#6a3328';
  // legs in iron greaves
  ctx.fillStyle = IRON_DARK;
  rr(ctx, -8, -24, 7, 20, 2);
  ctx.fill();
  rr(ctx, 1, -24, 7, 20, 2);
  ctx.fill();
  ctx.fillStyle = IRON;
  rr(ctx, -9, -7, 9, 7, 2);
  ctx.fill();
  rr(ctx, 1, -7, 9, 7, 2);
  ctx.fill();
  // long coat
  ctx.fillStyle = twoTone(ctx, coat, -12, 12);
  ctx.beginPath();
  ctx.moveTo(-11, -48);
  ctx.lineTo(11, -48);
  ctx.lineTo(13, -18);
  ctx.lineTo(-13, -18);
  ctx.closePath();
  ctx.fill();
  // iron gorget and studded belt
  ctx.fillStyle = IRON;
  rr(ctx, -9, -50, 18, 6, 2);
  ctx.fill();
  ctx.fillStyle = '#2b201a';
  ctx.fillRect(-12, -28, 24, 4);
  rivets(ctx, [[-8, -26], [-2, -26], [4, -26], [9, -26]]);
  // head: iron skullcap with a slit visor
  ctx.fillStyle = '#c99a72';
  ctx.beginPath();
  ctx.arc(0, -57, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = twoTone(ctx, '#7d868f', -8, 8);
  ctx.beginPath();
  ctx.arc(0, -58, 8, Math.PI * 1.02, Math.PI * 1.98);
  ctx.lineTo(8, -54);
  ctx.lineTo(-8, -54);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1310';
  ctx.fillRect(-6, -58, 12, 2);
  eye(ctx, -3, -57, 1);
  if (look === 'gunner') {
    // rivet gun: a squat iron barrel with a hopper of red-hot rivets
    ctx.fillStyle = IRON_DARK;
    rr(ctx, -26, -42, 24, 8, 3);
    ctx.fill();
    ctx.fillStyle = IRON;
    rr(ctx, -8, -46, 10, 14, 2);
    ctx.fill();
    ctx.fillStyle = RIVET;
    ctx.fillRect(-28, -40, 3, 4);
    rivets(ctx, [[-4, -44], [-4, -36]]);
  } else {
    // the chain: coiled over the shoulder, a hook swinging from the hand
    ctx.strokeStyle = '#a9b1b8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.ellipse(-12 - i * 4, -38 + i * 3, 3, 2, 0.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-26, -29);
    ctx.quadraticCurveTo(-30, -20, -24, -14);
    ctx.stroke();
  }
  rim(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-11, -48);
    ctx.lineTo(-13, -18);
  });
  ctx.restore();
}

function drawDrone(ctx, s, look) {
  ctx.save();
  ctx.scale(s, s);
  const copper = look === 'copper';
  const body = copper ? '#c8743a' : IRON;
  // it hovers: a soft shadow gap and a glow under it
  ctx.fillStyle = copper ? 'rgba(255,170,90,0.35)' : 'rgba(120,220,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -12, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // rotor arms
  ctx.strokeStyle = IRON_DARK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-20, -40);
  ctx.lineTo(20, -40);
  ctx.stroke();
  ctx.fillStyle = 'rgba(230,240,255,0.35)';
  for (const rx of [-20, 20]) {
    ctx.beginPath();
    ctx.ellipse(rx, -43, 11, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // round body with a lens
  ctx.fillStyle = twoTone(ctx, body, -12, 12);
  ctx.beginPath();
  ctx.arc(0, -32, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(body, 0.7);
  ctx.fillRect(-12, -33, 24, 3);
  ctx.fillStyle = '#16100c';
  ctx.beginPath();
  ctx.arc(-4, -31, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = copper ? '#ffcf7a' : '#ff6a3a';
  ctx.beginPath();
  ctx.arc(-4, -31, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // dangling spark prong
  ctx.strokeStyle = copper ? '#e09a52' : '#b8c0c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, -14);
  ctx.moveTo(-3, -14);
  ctx.lineTo(3, -14);
  ctx.stroke();
  rivets(ctx, [[6, -38], [8, -28]]);
  rim(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, -32, 12, Math.PI * 0.7, Math.PI * 1.3);
  });
  ctx.restore();
}

function drawWalker(ctx, s, look) {
  ctx.save();
  ctx.scale(s, s);
  // three long jointed legs
  ctx.strokeStyle = IRON_DARK;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -50);
  ctx.lineTo(-18, -28);
  ctx.lineTo(-14, 0);
  ctx.moveTo(6, -50);
  ctx.lineTo(18, -28);
  ctx.lineTo(15, 0);
  ctx.moveTo(0, -50);
  ctx.lineTo(4, -22);
  ctx.lineTo(1, 2);
  ctx.stroke();
  rivets(ctx, [[-18, -28], [18, -28], [4, -22]]);
  // boiler body
  ctx.fillStyle = twoTone(ctx, '#7f8890', -14, 14);
  rr(ctx, -14, -74, 28, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#5a636c';
  ctx.fillRect(-14, -62, 28, 3);
  // stack with a puff
  ctx.fillStyle = IRON_DARK;
  ctx.fillRect(6, -86, 5, 13);
  ctx.fillStyle = 'rgba(235,225,210,0.6)';
  ctx.beginPath();
  ctx.arc(9, -90, 4, 0, Math.PI * 2);
  ctx.arc(13, -94, 3, 0, Math.PI * 2);
  ctx.fill();
  eye(ctx, -6, -66, 2.2);
  if (look === 'tongs') {
    // pincer arm
    ctx.strokeStyle = IRON;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -60);
    ctx.lineTo(-28, -52);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-28, -52);
    ctx.lineTo(-34, -58);
    ctx.moveTo(-28, -52);
    ctx.lineTo(-35, -48);
    ctx.stroke();
  } else {
    // bolt launcher on top
    ctx.fillStyle = IRON_DARK;
    ctx.save();
    ctx.translate(-4, -78);
    ctx.rotate(-0.35);
    rr(ctx, -16, -4, 22, 8, 3);
    ctx.fill();
    ctx.fillStyle = RIVET;
    ctx.fillRect(-18, -2, 4, 4);
    ctx.restore();
  }
  rivets(ctx, [[-10, -70], [10, -70], [-10, -52], [10, -52]]);
  rim(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-14, -70);
    ctx.lineTo(-14, -50);
  });
  ctx.restore();
}

/** Trims that turn a body plan into its variant: glowing vents, an ore crust, an anvil, a lance. */
function drawLook(ctx, s, body, look) {
  ctx.save();
  ctx.scale(s, s);
  if (look === 'ember') {
    ctx.fillStyle = '#ff7a2a';
    for (const [x, y] of [[-6, -26], [0, -27], [6, -26]]) {
      ctx.beginPath();
      ctx.ellipse(x, y, 2.2, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,140,60,0.55)';
    ctx.beginPath();
    ctx.arc(-16, -36, 3, 0, Math.PI * 2);
    ctx.arc(-12, -42, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (look === 'ore') {
    ctx.fillStyle = '#b07a3e';
    for (const [x, y, r] of [[-8, -24, 4], [2, -28, 5], [10, -23, 3.5]]) {
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x, y - r * 1.3);
      ctx.lineTo(x + r, y);
      ctx.closePath();
      ctx.fill();
    }
  } else if (look === 'anvil') {
    ctx.fillStyle = '#3a4047';
    ctx.beginPath();
    ctx.moveTo(-14, -92);
    ctx.lineTo(14, -92);
    ctx.lineTo(18, -86);
    ctx.lineTo(8, -86);
    ctx.lineTo(6, -80);
    ctx.lineTo(-6, -80);
    ctx.lineTo(-8, -86);
    ctx.lineTo(-14, -86);
    ctx.closePath();
    ctx.fill();
  } else if (look === 'lancer') {
    ctx.strokeStyle = '#8a6a44';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -36);
    ctx.lineTo(-34, -50);
    ctx.stroke();
    ctx.fillStyle = '#d7dde2';
    ctx.beginPath();
    ctx.moveTo(-34, -50);
    ctx.lineTo(-44, -54);
    ctx.lineTo(-33, -46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3d7fd0';
    ctx.beginPath();
    ctx.moveTo(-2, -70);
    ctx.quadraticCurveTo(6, -86, 16, -80);
    ctx.quadraticCurveTo(8, -78, 2, -68);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** The boss trim: a copper crown and a gold chain of office, drawn over the enlarged body. */
function drawBossTrim(ctx, s, height, look) {
  ctx.save();
  ctx.scale(s, s);
  const top = -height - (look === 'anvil' ? 18 : 4);
  ctx.fillStyle = '#e0a63a';
  ctx.beginPath();
  ctx.moveTo(-10, top + 8);
  ctx.lineTo(-10, top);
  ctx.lineTo(-5, top + 4);
  ctx.lineTo(0, top - 3);
  ctx.lineTo(5, top + 4);
  ctx.lineTo(10, top);
  ctx.lineTo(10, top + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a3a';
  ctx.beginPath();
  ctx.arc(0, top + 4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const BODY_DRAW = { hound: drawHound, golem: drawGolem, crawler: drawCrawler, knight: drawKnight, raider: drawRaider, drone: drawDrone, walker: drawWalker };
const BODY_HEIGHT = { hound: 40, golem: 80, crawler: 34, knight: 84, raider: 66, drone: 48, walker: 90 };

/** Height in pixels of an Ironbound figure at scale 1. */
export function foeFigureHeight(unit) {
  const def = ENEMIES[unit.kind];
  return (BODY_HEIGHT[def?.body] ?? 70) * (unit.boss ? 1.3 : 1);
}

/** Draw an Ironbound unit with its feet at the current origin, scale `s`. */
export function drawFoe(ctx, unit, s) {
  const def = ENEMIES[unit.kind] ?? {};
  const k = s * (unit.boss ? 1.3 : 1);
  (BODY_DRAW[def.body] ?? drawKnight)(ctx, k, def.look);
  if (def.look) drawLook(ctx, k, def.body, def.look);
  if (unit.boss) drawBossTrim(ctx, k, BODY_HEIGHT[def.body] ?? 70, def.look);
}
