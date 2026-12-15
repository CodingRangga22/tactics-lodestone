// Colours, fonts and the little colour maths every renderer shares (golden-hour quarry: warm stone, teal water, copper, magnet blue).

export const FONT = 'Bahnschrift, "Segoe UI", "Trebuchet MS", "Noto Sans Condensed", Arial, sans-serif';
export const FONT_NARROW = '"Bahnschrift SemiCondensed", Bahnschrift, "Arial Narrow", "Noto Sans Condensed", "Segoe UI", sans-serif';

export const COLORS = {
  ink: '#1c1714',
  panel: 'rgba(33, 30, 34, 0.90)',
  panelSolid: '#221f24',
  panelEdge: 'rgba(255, 214, 160, 0.28)',
  panelLine: 'rgba(255, 214, 160, 0.14)',
  cream: '#f6e7c8',
  creamDim: '#c9b894',
  muted: '#9d8f7c',
  gold: '#ffc861',
  copper: '#d9823b',
  magnet: '#63d4ff',
  magnetDeep: '#2a9bd8',
  repel: '#ff7ad1',
  crew: '#3fd0b8',
  crewDeep: '#1d8f7f',
  foe: '#ff6a4a',
  foeDeep: '#b83a26',
  good: '#7be08a',
  bad: '#ff6a5a',
  miss: '#ffd166',
  move: '#8fe6ff',
  attack: '#ff8a6a',
  white: '#ffffff',
};

/** Terrain top-face colours (lit), by terrain kind. */
export const TERRAIN_TOP = {
  stone: '#dcaa68',
  moss: '#a4ad5c',
  sand: '#efd49b',
  shallow: '#5cbcb4',
  plank: '#b07a43',
  spikes: '#c79a62',
  rubble: '#c99a60',
  crate: '#d3a466',
  pit: '#b78550',
  deep: '#1f6f7b',
  forge: '#e0662a',
  pylon: '#c4955c',
};

function parse(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Multiply a colour's channels by f (f < 1 darkens, f > 1 lightens), as rgb(). */
export function shade(hex, f) {
  const [r, g, b] = parse(hex);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

/** Blend two colours: t = 0 gives a, t = 1 gives b. */
export function mix(a, b, t) {
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const m = (x, y) => Math.round(x + (y - x) * t);
  return `rgb(${m(r1, r2)},${m(g1, g2)},${m(b1, b2)})`;
}

export function alpha(hex, a) {
  const [r, g, b] = parse(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** A small stable hash of a tile, for speckles and variety that never change between frames. */
export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
