// The twelve terrain kinds and the board grid: what can be walked, what a slide does on entering, heights.

/**
 * Each kind: walk (a unit may stand there), cost (move points to enter), slide (what a sliding or
 * shoved unit does on entering: pass, stop, block, fall, sink, burn), hurt (damage on entering by
 * slide), standHurt (damage for ending a move there), legend (the short line the board legend shows).
 */
export const TERRAIN = {
  stone:   { code: '.', name: 'Sandstone',     walk: true,  cost: 1, slide: 'pass',  legend: 'open ground' },
  moss:    { code: ',', name: 'Moss terrace',  walk: true,  cost: 1, slide: 'pass',  legend: 'open ground' },
  sand:    { code: 's', name: 'Loose sand',    walk: true,  cost: 2, slide: 'stop',  legend: 'slow · stops slides' },
  shallow: { code: '-', name: 'Shallow water', walk: true,  cost: 2, slide: 'pass',  legend: 'slow · douses fire', douse: true },
  plank:   { code: '=', name: 'Plank bridge',  walk: true,  cost: 1, slide: 'pass',  legend: 'bridge over a gap' },
  spikes:  { code: '^', name: 'Iron spikes',   walk: true,  cost: 1, slide: 'pass',  legend: '-3 on slide, -1 to stand', hurt: 3, standHurt: 1 },
  rubble:  { code: '#', name: 'Rubble',        walk: false, cost: 99, slide: 'block', legend: 'blocks · crash -2' },
  crate:   { code: 'c', name: 'Ore crate',     walk: false, cost: 99, slide: 'block', legend: 'blocks · crash -2' },
  pit:     { code: 'o', name: 'Quarry pit',    walk: false, cost: 99, slide: 'fall',  legend: 'falls in · KO' },
  deep:    { code: '~', name: 'Deep water',    walk: false, cost: 99, slide: 'sink',  legend: 'iron sinks · KO' },
  forge:   { code: '*', name: 'Forge slag',    walk: false, cost: 99, slide: 'burn',  legend: '-4 · burns · stops', hurt: 4 },
  pylon:   { code: 'P', name: 'Lodestone pylon', walk: false, cost: 99, slide: 'block', legend: 'the magnet · blocks' },
};

export const TERRAIN_KINDS = Object.keys(TERRAIN);
export const TERRAIN_COUNT = TERRAIN_KINDS.length;

const BY_CODE = new Map(TERRAIN_KINDS.map((kind) => [TERRAIN[kind].code, kind]));

/** Terrain kind for a map character; anything unknown is sandstone. */
export function terrainFromCode(ch) {
  return BY_CODE.get(ch) ?? 'stone';
}

/** Build the tile grid from rows of terrain codes and rows of height digits. */
export function buildTiles(rows, heights) {
  const h = rows.length;
  const w = rows[0].length;
  const tiles = new Array(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const t = terrainFromCode(rows[y][x]);
      const digit = heights ? Number.parseInt(heights[y][x], 10) : 1;
      tiles[y * w + x] = { t, h: Number.isFinite(digit) ? digit : 1 };
    }
  }
  return { w, h, tiles };
}

export function inBounds(state, x, y) {
  return x >= 0 && y >= 0 && x < state.w && y < state.h;
}

export function tileAt(state, x, y) {
  return inBounds(state, x, y) ? state.tiles[y * state.w + x] : null;
}

export function terrainAt(state, x, y) {
  const tile = tileAt(state, x, y);
  return tile ? TERRAIN[tile.t] : null;
}

/** Change a tile's terrain (Raise Rubble, Dig Pit, Bridge Plank) and keep its height. */
export function setTerrain(state, x, y, kind) {
  const tile = tileAt(state, x, y);
  if (tile) tile.t = kind;
}

/** Height of the standing surface (a pit or deep water counts as a hole one level down). */
export function surfaceHeight(state, x, y) {
  const tile = tileAt(state, x, y);
  return tile ? tile.h : 0;
}

/** The terrain kinds present on this board, in table order (for the on-board legend). */
export function terrainsPresent(state) {
  const seen = new Set(state.tiles.map((tile) => tile.t));
  return TERRAIN_KINDS.filter((kind) => seen.has(kind));
}

export const DIRS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}
