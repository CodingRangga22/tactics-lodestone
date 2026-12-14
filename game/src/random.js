// Seeded random numbers (mulberry32) kept as one integer on the battle state, so clones and forecasts roll identically.

/** Advance the integer seed held in `holder.rng` and return a float in [0, 1). */
export function nextRandom(holder) {
  let t = (holder.rng = (holder.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** An integer in [min, max], inclusive. */
export function randomInt(holder, min, max) {
  return min + Math.floor(nextRandom(holder) * (max - min + 1));
}

/** One element of a non-empty array. */
export function randomPick(holder, list) {
  return list[Math.floor(nextRandom(holder) * list.length)];
}

/** Mix a seed with a salt into a fresh 32-bit seed (for per-battle variants). */
export function mixSeed(seed, salt) {
  let h = (seed ^ Math.imul(salt + 0x9e3779b9, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}
