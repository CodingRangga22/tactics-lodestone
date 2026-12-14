// The eight statuses a unit can carry, how long they last, and the helpers that add, read and expire them.

export const STATUSES = {
  anchored: { name: 'Anchored', glyph: 'A', short: 'ANC', color: '#6fb7ff', desc: 'Does not slide at the end of the round.' },
  braced:   { name: 'Braced',   glyph: 'B', short: 'BRC', color: '#9ad0ff', desc: 'Anchored, and takes 2 less damage.' },
  tagged:   { name: 'Iron-tagged', glyph: 'T', short: 'TAG', color: '#4fd6ff', desc: 'Counts as iron and slides 1 tile further.' },
  burning:  { name: 'Burning',  glyph: 'F', short: 'BRN', color: '#ff8a3d', desc: 'Takes 2 at the end of each round; water douses it.' },
  stunned:  { name: 'Stunned',  glyph: '!', short: 'STN', color: '#ffd166', desc: 'Skips its next action (crashes stun).' },
  slowed:   { name: 'Slowed',   glyph: 'S', short: 'SLW', color: '#b49cff', desc: 'Moves 2 fewer tiles.' },
  rallied:  { name: 'Rallied',  glyph: 'R', short: 'RLY', color: '#ffb84d', desc: 'Deals 1 more damage.' },
  marked:   { name: 'Marked',   glyph: 'M', short: 'MRK', color: '#ff6b6b', desc: 'Attacks against it hit 15% more often.' },
};

export const STATUS_IDS = Object.keys(STATUSES);
export const STATUS_COUNT = STATUS_IDS.length;

export function addStatus(unit, id, rounds) {
  unit.status[id] = Math.max(unit.status[id] ?? 0, rounds);
}

export function hasStatus(unit, id) {
  return (unit.status[id] ?? 0) > 0;
}

export function clearStatus(unit, id) {
  delete unit.status[id];
}

/** Count every status down by one round and drop the spent ones. */
export function expireStatuses(unit) {
  for (const id of Object.keys(unit.status)) {
    unit.status[id] -= 1;
    if (unit.status[id] <= 0) delete unit.status[id];
  }
}

/** The statuses a unit carries now, as [{id, rounds, ...def}]. */
export function listStatuses(unit) {
  return Object.keys(unit.status)
    .filter((id) => unit.status[id] > 0)
    .map((id) => ({ id, rounds: unit.status[id], ...STATUSES[id] }));
}
