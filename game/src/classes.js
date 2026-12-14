// The ten Stonewright crew classes: hit points, move, weight (iron-shod classes are pulled too), gear, abilities and the one a camp upgrade unlocks.

/**
 * weight: 'leather' | 'rope' | 'wood' | 'copper' never slide, 'stone' never slides and is hard to
 * shove; 'iron' classes are pulled by the magnet like the Ironbound (the risk) and hit harder (the
 * reward). abilities: the ability ids on the class card, in key order 1-5. locked: the ability a
 * camp upgrade unlocks (it joins the card in place of nothing: cards hold five).
 */
export const CLASSES = {
  foreman: {
    name: 'Foreman', role: 'Carries the Lodestone', hp: 12, move: 4, iron: false, weight: 'leather',
    gear: 'sledge', hat: 'brim', cloth: '#2fa39a',
    abilities: ['sledge', 'plant', 'lift', 'flip', 'switch'], locked: null,
    blurb: 'Plants, lifts and flips the portable Lodestone. Wherever it stands, iron comes to it.',
  },
  hookwright: {
    name: 'Hookwright', role: 'Drags and tags', hp: 10, move: 4, iron: false, weight: 'rope',
    gear: 'hook', hat: 'hood', cloth: '#e0b23f',
    abilities: ['hook', 'tag', 'chisel', 'anchor'], locked: 'harpoon',
    blurb: 'Hooks a foe along a line, over pits if you like, and tags things so the magnet wants them too.',
  },
  slinger: {
    name: 'Slinger', role: 'Ranged stones', hp: 8, move: 4, iron: false, weight: 'leather',
    gear: 'sling', hat: 'band', cloth: '#d9643a',
    abilities: ['sling', 'lodeshot', 'hobble', 'spot'], locked: 'volley',
    blurb: 'Sling stones from the terraces. A lodeshot pellet makes its target slide further this round.',
  },
  mason: {
    name: 'Mason', role: 'Iron-shod wall', hp: 14, move: 3, iron: true, heavy: true, weight: 'iron',
    gear: 'slab', hat: 'helm', cloth: '#4f7fd0',
    abilities: ['maul', 'shove', 'rubble', 'brace'], locked: 'quake',
    blurb: 'Iron boots: the magnet pulls the Mason too, so brace or plan for it. Raises rubble to stop a slide.',
  },
  quarrier: {
    name: 'Quarrier', role: 'Digs pits', hp: 11, move: 3, iron: false, weight: 'stone',
    gear: 'pick', hat: 'cap', cloth: '#8a6a4a',
    abilities: ['pick', 'dig', 'fill', 'sandbag'], locked: 'sinkhole',
    blurb: 'Opens a pit where the pull will end, fills one the crew must cross, spreads sand to stop a slide.',
  },
  plankwright: {
    name: 'Plankwright', role: 'Bridges and crates', hp: 10, move: 4, iron: false, weight: 'wood',
    gear: 'plank', hat: 'kerchief', cloth: '#6f9a3a',
    abilities: ['mallet', 'bridge', 'crate', 'lever'], locked: 'scaffold',
    blurb: 'Lays planks over pits and water, drops crates to wall a slide, levers a foe two tiles over.',
  },
  mender: {
    name: 'Mender', role: 'Heals and rallies', hp: 9, move: 4, iron: false, weight: 'leather',
    gear: 'satchel', hat: 'wide', cloth: '#b4508a',
    abilities: ['poultice', 'rally', 'douse', 'staff'], locked: 'salve',
    blurb: 'Poultices, a rallying call that adds 1 to every blow, and a bucket for burns and binds.',
  },
  coilwright: {
    name: 'Coilwright', role: 'Works the field', hp: 9, move: 4, iron: false, weight: 'copper',
    gear: 'coil', hat: 'goggles', cloth: '#3f8fb4',
    abilities: ['spark', 'surge', 'overcharge', 'relay'], locked: 'arc',
    blurb: 'Copper coils, never pulled. Surges a magnet to pull now, overcharges it to pull further, throws pylons from afar.',
  },
  warden: {
    name: 'Warden', role: 'Iron shield', hp: 15, move: 3, iron: true, heavy: true, weight: 'iron',
    gear: 'shield', hat: 'greathelm', cloth: '#7a5ab4',
    abilities: ['bash', 'bulwark', 'ironwill', 'pike'], locked: 'laststand',
    blurb: 'Iron plate and a tower shield: pulled like the Ironbound, so stand it where the pull helps.',
  },
  stoker: {
    name: 'Stoker', role: 'Fire and bellows', hp: 10, move: 4, iron: false, weight: 'leather',
    gear: 'bellows', hat: 'mask', cloth: '#c8502a',
    abilities: ['ember', 'bellows', 'stoke', 'quench'], locked: 'firewall',
    blurb: 'Blasts a foe two tiles with the bellows, stokes a new forge tile, sets the Ironbound burning.',
  },
};

export const CLASS_IDS = Object.keys(CLASSES);
export const CLASS_COUNT = CLASS_IDS.length;

/** Weight pips for the class card: 1 light (never pulled), 2 stone (never pulled, hard to shove), 3 iron (pulled). */
export function weightPips(classId) {
  const cls = CLASSES[classId];
  if (cls.iron) return 3;
  return cls.weight === 'stone' ? 2 : 1;
}

/** The weight line on a class card. */
export function weightNote(classId) {
  const cls = CLASSES[classId];
  if (cls.iron) return 'IRON · PULLED';
  if (cls.weight === 'copper') return 'COPPER · NOT PULLED';
  return `${cls.weight.toUpperCase()} · NOT PULLED`;
}
