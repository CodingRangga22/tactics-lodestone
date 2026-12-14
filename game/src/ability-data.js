// Every crew ability as data: what it does, what it may target, its range, damage, odds and the glyph on its card.

/**
 * kind: strike, shove, hook, status, plant, lift, flip, switch, terrain, raise, heal, cleanse, quake,
 * surge, overcharge. target: foe | unit | ally | self | empty | gap (pit or deep water) | hot (forge)
 * | magnet | pylon | lodestone. range: [min, max] Manhattan; line: same row or column. dmg: [min, max];
 * hit: base % (absent = sure). status: {id, rounds} (or statuses: [...]). Extras: tiles (shove
 * distance), push (a strike that also shoves), splash (damage to foes beside the target), ironBonus
 * (more damage on iron), arc (damage to every iron unit beside the target), area (radius for allies),
 * heal, terrain, burnAround (burning on units next to the new tile).
 */
export const ABILITIES = {
  // Foreman
  sledge:     { name: 'Sledge',          kind: 'strike', target: 'foe', range: [1, 1], dmg: [3, 5], hit: 95, icon: 'hammer', desc: 'Melee blow.' },
  plant:      { name: 'Plant Lodestone', kind: 'plant', target: 'empty', range: [1, 1], icon: 'magnet', desc: 'Set the Lodestone down: from now on it pulls iron.' },
  lift:       { name: 'Lift Lodestone',  kind: 'lift', target: 'lodestone', range: [1, 1], icon: 'lift', desc: 'Pick the Lodestone up: it stops pulling while carried.' },
  flip:       { name: 'Flip Polarity',   kind: 'flip', target: 'magnet', range: [1, 5], icon: 'flip', desc: 'A magnet in range repels instead of pulls (or back).' },
  switch:     { name: 'Throw Switch',    kind: 'switch', target: 'pylon', range: [1, 2], icon: 'lever', desc: 'Turn a pylon on or off.' },
  // Hookwright
  hook:       { name: 'Hook Pull',       kind: 'hook', target: 'foe', range: [2, 4], line: true, dmg: [1, 1], hit: 90, ranged: true, icon: 'hook', desc: 'Drag a foe along the line to you, over whatever lies between.' },
  tag:        { name: 'Iron Tag',        kind: 'status', target: 'unit', range: [1, 4], hit: 90, ranged: true, status: { id: 'tagged', rounds: 2 }, icon: 'tag', desc: 'Target counts as iron and slides 1 further for 2 rounds.' },
  chisel:     { name: 'Chisel Jab',      kind: 'strike', target: 'foe', range: [1, 1], dmg: [2, 4], hit: 95, status: { id: 'marked', rounds: 2 }, icon: 'chisel', desc: 'Melee jab that marks the foe (+15% to hit it).' },
  anchor:     { name: 'Anchor Line',     kind: 'status', target: 'ally', range: [0, 3], status: { id: 'anchored', rounds: 2 }, icon: 'anchor', desc: 'Stake an ally (or yourself) down: no slide for 2 rounds.' },
  harpoon:    { name: 'Harpoon',         kind: 'hook', target: 'foe', range: [2, 6], line: true, dmg: [2, 3], hit: 80, ranged: true, icon: 'hook', desc: 'A long hook throw that bites: drag from six tiles away.', unlock: true },
  // Slinger
  sling:      { name: 'Sling Stone',     kind: 'strike', target: 'foe', range: [2, 5], dmg: [3, 5], hit: 85, ranged: true, icon: 'stone', desc: 'Ranged stone. Height helps, distance and cover hurt.' },
  lodeshot:   { name: 'Lodeshot',        kind: 'strike', target: 'foe', range: [2, 4], dmg: [1, 2], hit: 85, ranged: true, status: { id: 'tagged', rounds: 1 }, icon: 'tag', desc: 'An iron pellet: the target slides 1 further this round.' },
  hobble:     { name: 'Hobble Shot',     kind: 'strike', target: 'foe', range: [2, 4], dmg: [1, 2], hit: 85, ranged: true, status: { id: 'slowed', rounds: 2 }, icon: 'snare', desc: 'Leg shot: target moves 2 less for 2 rounds.' },
  spot:       { name: "Spotter's Mark",  kind: 'status', target: 'foe', range: [1, 6], status: { id: 'marked', rounds: 2 }, icon: 'eye', desc: 'Mark a foe: every attack on it hits 15% more often.' },
  volley:     { name: 'Volley',          kind: 'strike', target: 'foe', range: [2, 5], dmg: [2, 3], hit: 80, ranged: true, splash: 1, icon: 'stone', desc: 'A spray of stones: 1 more to every foe beside the target.', unlock: true },
  // Mason
  maul:       { name: 'Maul',            kind: 'strike', target: 'foe', range: [1, 1], dmg: [4, 6], hit: 90, icon: 'hammer', desc: 'Heavy melee blow.' },
  shove:      { name: 'Shove',           kind: 'shove', target: 'unit', range: [1, 1], dmg: [1, 1], tiles: 1, icon: 'push', desc: 'Push an adjacent unit 1 tile: into a pit, water or another unit.' },
  rubble:     { name: 'Raise Rubble',    kind: 'terrain', target: 'empty', range: [1, 3], terrain: 'rubble', icon: 'rubble', desc: 'Heave up a rubble block: it stops a slide (crash -2) and gives cover.' },
  brace:      { name: 'Brace',           kind: 'status', target: 'self', range: [0, 0], status: { id: 'braced', rounds: 1 }, icon: 'brace', desc: 'Dig in: no slide this round and take 2 less damage.' },
  quake:      { name: 'Quake Stomp',     kind: 'quake', target: 'self', range: [0, 0], tiles: 1, icon: 'push', desc: 'Iron boots stamp: every unit beside the Mason is shoved 1 away.', unlock: true },
  // Quarrier
  pick:       { name: 'Pick Strike',     kind: 'strike', target: 'foe', range: [1, 1], dmg: [2, 4], hit: 95, icon: 'pick', desc: 'A quarry pick to the rivets.' },
  dig:        { name: 'Dig Pit',         kind: 'terrain', target: 'empty', range: [1, 1], terrain: 'pit', icon: 'pit', desc: 'Open a pit beside you: whatever slides into it is gone.' },
  fill:       { name: 'Fill Gap',        kind: 'terrain', target: 'gap', range: [1, 2], terrain: 'stone', icon: 'fill', desc: 'Shovel a pit or deep water full: solid ground.' },
  sandbag:    { name: 'Sandbag',         kind: 'terrain', target: 'empty', range: [1, 2], terrain: 'sand', icon: 'sand', desc: 'Spread sand: a slide that reaches it stops there.' },
  sinkhole:   { name: 'Sinkhole',        kind: 'terrain', target: 'empty', range: [2, 3], terrain: 'pit', icon: 'pit', desc: 'Undermine a tile further off: a pit opens there.', unlock: true },
  // Plankwright
  mallet:     { name: 'Mallet',          kind: 'strike', target: 'foe', range: [1, 1], dmg: [1, 3], hit: 85, status: { id: 'stunned', rounds: 1 }, icon: 'hammer', desc: 'A clout that rings the helmet: stunned, it loses its next action.' },
  bridge:     { name: 'Bridge Plank',    kind: 'terrain', target: 'gap', range: [1, 2], terrain: 'plank', icon: 'plank', desc: 'Lay a plank over a pit or deep water: a walkway (and no longer a trap).' },
  crate:      { name: 'Drop Crate',      kind: 'terrain', target: 'empty', range: [1, 2], terrain: 'crate', icon: 'crate', desc: 'Drop an ore crate: a wall that stops a slide (crash -2).' },
  lever:      { name: 'Lever Bar',       kind: 'shove', target: 'unit', range: [1, 1], dmg: [0, 0], tiles: 2, icon: 'push', desc: 'Lever an adjacent unit 2 tiles away.' },
  scaffold:   { name: 'Scaffold',        kind: 'raise', target: 'empty', range: [1, 2], icon: 'raise', desc: 'Raise a tile one level: a ledge that stops slides and lifts a slinger.', unlock: true },
  // Mender
  poultice:   { name: 'Poultice',        kind: 'heal', target: 'ally', range: [0, 2], heal: 4, icon: 'heal', desc: 'Heal an ally (or yourself) 4.' },
  rally:      { name: 'Rallying Call',   kind: 'status', target: 'ally', range: [0, 3], status: { id: 'rallied', rounds: 2 }, icon: 'rally', desc: 'An ally deals 1 more with every blow for 2 rounds.' },
  douse:      { name: 'Douse',           kind: 'cleanse', target: 'ally', range: [0, 3], heal: 1, icon: 'drop', desc: 'Clear burning, slowed, stunned and tags from an ally, and heal 1.' },
  staff:      { name: 'Staff Rap',       kind: 'strike', target: 'foe', range: [1, 1], dmg: [1, 3], hit: 95, icon: 'staff', desc: 'A walking staff, swung hard.' },
  salve:      { name: 'Salve Round',     kind: 'heal', target: 'self', range: [0, 0], heal: 2, area: 2, icon: 'heal', desc: 'Heal every ally within 2 tiles 2.', unlock: true },
  // Coilwright
  spark:      { name: 'Spark Coil',      kind: 'strike', target: 'foe', range: [2, 4], dmg: [2, 3], hit: 85, ranged: true, ironBonus: 2, icon: 'spark', desc: 'A copper spark: +2 against iron.' },
  surge:      { name: 'Surge',           kind: 'surge', target: 'magnet', range: [1, 5], radius: 3, icon: 'surge', desc: 'Jolt a live magnet: iron within 3 of it slides 1 toward it now.' },
  overcharge: { name: 'Overcharge',      kind: 'overcharge', target: 'magnet', range: [1, 4], icon: 'surge', desc: 'A magnet pulls 1 tile further at the end of this round.' },
  relay:      { name: 'Remote Switch',   kind: 'switch', target: 'pylon', range: [1, 6], icon: 'lever', desc: 'Throw a pylon on or off from six tiles away.' },
  arc:        { name: 'Chain Arc',       kind: 'strike', target: 'foe', range: [1, 3], dmg: [2, 2], hit: 90, ranged: true, arc: 2, icon: 'spark', desc: 'The spark jumps: 2 to every iron unit beside the target.', unlock: true },
  // Warden
  bash:       { name: 'Shield Bash',     kind: 'strike', target: 'foe', range: [1, 1], dmg: [2, 3], hit: 90, push: 1, icon: 'shield', desc: 'Bash and push the foe 1 tile away.' },
  bulwark:    { name: 'Bulwark',         kind: 'status', target: 'self', range: [0, 0], status: { id: 'braced', rounds: 1 }, area: 1, icon: 'shield', desc: 'You and every ally beside you brace this round.' },
  ironwill:   { name: 'Iron Will',       kind: 'status', target: 'self', range: [0, 0], status: { id: 'anchored', rounds: 2 }, heal: 2, icon: 'anchor', desc: 'Plant your feet (no slide for 2 rounds) and heal 2.' },
  pike:       { name: 'Long Pike',       kind: 'strike', target: 'foe', range: [1, 2], line: true, dmg: [3, 4], hit: 85, reach: true, icon: 'chisel', desc: 'Strike two tiles off; at reach there is no counter.' },
  laststand:  { name: 'Last Stand',      kind: 'status', target: 'self', range: [0, 0], statuses: [{ id: 'braced', rounds: 1 }, { id: 'rallied', rounds: 2 }], icon: 'brace', desc: 'Brace and rally at once.', unlock: true },
  // Stoker
  ember:      { name: 'Ember Toss',      kind: 'strike', target: 'foe', range: [2, 4], dmg: [1, 2], hit: 85, ranged: true, status: { id: 'burning', rounds: 2 }, icon: 'fire', desc: 'A coal from the firebox: the target burns (-2 a round).' },
  bellows:    { name: 'Bellows Blast',   kind: 'shove', target: 'unit', range: [1, 3], line: true, dmg: [0, 0], tiles: 2, icon: 'wind', desc: 'A blast of air shoves a unit in line 2 tiles away from you.' },
  stoke:      { name: 'Stoke Forge',     kind: 'terrain', target: 'empty', range: [1, 2], terrain: 'forge', icon: 'fire', desc: 'Pour slag on a tile: a new forge tile (-4 and burning to what slides in).' },
  quench:     { name: 'Quench',          kind: 'terrain', target: 'hot', range: [1, 3], terrain: 'shallow', icon: 'drop', desc: 'Turn a forge tile to shallow water: safe to cross.' },
  firewall:   { name: 'Firewall',        kind: 'terrain', target: 'empty', range: [1, 3], terrain: 'forge', burnAround: 2, icon: 'fire', desc: 'A new forge tile, and everything beside it burns.', unlock: true },
};

export const ABILITY_IDS = Object.keys(ABILITIES);
export const ABILITY_COUNT = ABILITY_IDS.length;
