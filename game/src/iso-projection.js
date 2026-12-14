// Isometric projection: grid (x, y, height) to screen and back, sized to fit the board region, with back-to-front draw order.

/**
 * Fit a w x h board with heights up to maxH into region {x, y, w, h}. Returns a projection with
 * tw/th (tile diamond size), hz (pixels per height level) and the origin of tile (0, 0).
 */
export function createProjection(w, h, maxH, region, opts = {}) {
  const headroom = opts.headroom ?? 74;
  const base = opts.baseDepth ?? 1.6;
  const span = w + h;
  const byWidth = region.w / (span / 2);
  const byHeight = (region.h - headroom) / (span / 4 + (maxH + base) * 0.27);
  const tw = Math.min(opts.maxTile ?? 86, byWidth, byHeight);
  const th = tw / 2;
  const hz = tw * 0.27;
  const boardH = (span * th) / 2 + (maxH + base) * hz;
  const ox = region.x + region.w / 2 + ((h - w) * tw) / 4;
  const oy = region.y + headroom + (region.h - headroom - boardH) / 2 + maxH * hz;
  return {
    w,
    h,
    tw,
    th,
    hz,
    ox,
    oy,
    baseZ: -base,
    /** Centre of the top face of tile (x, y) standing at height z (x, y may be fractional). */
    center(x, y, z) {
      return { sx: ox + ((x - y) * tw) / 2, sy: oy + ((x + y) * th) / 2 + th / 2 - z * hz };
    },
  };
}

/** The four corners of a tile's top face: top, right, bottom, left. */
export function diamond(proj, x, y, z) {
  const c = proj.center(x, y, z);
  return [
    { x: c.sx, y: c.sy - proj.th / 2 },
    { x: c.sx + proj.tw / 2, y: c.sy },
    { x: c.sx, y: c.sy + proj.th / 2 },
    { x: c.sx - proj.tw / 2, y: c.sy },
  ];
}

/** Tiles in painter's order: back (small x + y) to front, left to right within a row. */
export function drawOrder(w, h) {
  const order = [];
  for (let d = 0; d <= w + h - 2; d += 1) {
    for (let x = Math.max(0, d - h + 1); x <= Math.min(w - 1, d); x += 1) order.push({ x, y: d - x });
  }
  return order;
}

function insideDiamond(pts, px, py) {
  const c = { x: pts[0].x, y: pts[1].y };
  const hw = pts[1].x - c.x;
  const hh = pts[2].y - c.y;
  return Math.abs(px - c.x) / hw + Math.abs(py - c.y) / hh <= 1;
}

/**
 * The tile whose top face is under the screen point, front-most first; null if none. `prefer`
 * (a Set of "x,y"): when one of those tiles is under the point too, it wins even if a taller tile
 * in front overlaps it (a low target tile stays clickable behind a terrace).
 */
export function pickTile(proj, heightAt, px, py, prefer = null) {
  const order = drawOrder(proj.w, proj.h);
  let first = null;
  for (let i = order.length - 1; i >= 0; i -= 1) {
    const { x, y } = order[i];
    if (!insideDiamond(diamond(proj, x, y, heightAt(x, y)), px, py)) continue;
    if (!prefer || prefer.has(`${x},${y}`)) return { x, y };
    if (!first) first = { x, y };
  }
  return first;
}
