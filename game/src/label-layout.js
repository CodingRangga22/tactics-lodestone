// Keeps the board readable: places each floating label at the first nearby spot that touches no figure, HP bar or other label.

function overlaps(a, b, pad) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

function overlapArea(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * A layout pass for one frame. `obstacles` are rects {x, y, w, h, owner?} that labels must not cover
 * (figures and HP bars); `bounds` keeps labels inside the board area.
 */
export function createLabelLayout(obstacles, bounds) {
  const taken = obstacles.map((o) => ({ ...o }));
  return {
    /** Reserve a rect that is already drawn (the forecast bubble). */
    reserve(rect) {
      taken.push({ ...rect });
    },
    /**
     * Place a w x h label near (ax, ay). `spots` are offsets of the label's centre from the anchor,
     * tried in order; a label may cover its own unit's rects only when `owner` matches. Returns the
     * top-left {x, y} chosen (the least-covering spot when none is clear).
     */
    place(ax, ay, w, h, spots, owner = null) {
      let best = null;
      const all = [...spots, ...RING.map((r) => ({ ...r, far: true }))];
      for (const s of all) {
        const rect = { x: Math.round(ax + s.dx - w / 2), y: Math.round(ay + s.dy - h / 2), w, h };
        if (bounds) {
          rect.x = Math.max(bounds.x, Math.min(bounds.x + bounds.w - w, rect.x));
          rect.y = Math.max(bounds.y, Math.min(bounds.y + bounds.h - h, rect.y));
        }
        let cover = 0;
        for (const t of taken) {
          if (owner && t.owner === owner && t.kind === 'figure') continue;
          if (overlaps(rect, t, 2)) cover += overlapArea(rect, t) + 1;
        }
        if (cover === 0) {
          best = { ...rect, far: !!s.far };
          break;
        }
        if (!best || cover < best.cover) best = { ...rect, cover, far: !!s.far };
      }
      taken.push({ x: best.x, y: best.y, w, h, owner, kind: 'label' });
      return best;
    },
  };
}

/** Candidate spots above an anchor, then to the sides, then higher. */
export const SPOTS_ABOVE = [
  { dx: 0, dy: 0 }, { dx: 34, dy: -6 }, { dx: -34, dy: -6 }, { dx: 0, dy: -20 }, { dx: 56, dy: 8 }, { dx: -56, dy: 8 }, { dx: 0, dy: -38 },
];

/** Candidate spots at ground level: under the anchor, then around it. */
export const SPOTS_GROUND = [
  { dx: 0, dy: 14 }, { dx: 0, dy: 30 }, { dx: 46, dy: 18 }, { dx: -46, dy: 18 }, { dx: 0, dy: 46 }, { dx: 70, dy: 6 }, { dx: -70, dy: 6 }, { dx: 0, dy: -10 },
];

/** When every nearby spot is taken: rings further out (the caller draws a leader line back). */
const RING = [];
for (const r of [48, 70, 95, 125]) {
  for (let k = 0; k < 12; k += 1) {
    const a = -Math.PI / 2 + (k * Math.PI) / 6;
    RING.push({ dx: Math.round(Math.cos(a) * r * 1.3), dy: Math.round(Math.sin(a) * r * 0.8) });
  }
}

/** A thin leader line from a displaced label back to the thing it names. */
export function drawLeader(ctx, rect, ax, ay) {
  const cx = Math.max(rect.x, Math.min(rect.x + rect.w, ax));
  const cy = Math.max(rect.y, Math.min(rect.y + rect.h, ay));
  ctx.strokeStyle = 'rgba(255,240,210,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,210,0.95)';
  ctx.beginPath();
  ctx.arc(ax, ay, 2.5, 0, Math.PI * 2);
  ctx.fill();
}
