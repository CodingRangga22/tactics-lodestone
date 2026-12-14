// The Stonewright crew classes: hit points, move, weight (iron-shod classes are pulled too), gear and abilities.

/**
 * weight: 'stone' | 'leather' | 'wood' never slide; 'iron' classes are pulled by the magnet like the
 * Ironbound (the risk) and hit harder (the reward). abilities: the ability ids on the class card, in
 * key order 1-5; locked: ability ids that a camp upgrade unlocks.
 */
export const CLASSES = {
  foreman: {
    name: 'Foreman',
    role: 'Carries the Lodestone',
    hp: 12,
    move: 4,
    iron: false,
    weight: 'leather',
    gear: 'sledge',
    hat: 'brim',
    cloth: '#2fa39a',
    abilities: ['sledge', 'plant', 'lift', 'flip', 'switch'],
    blurb: 'Plants, lifts and flips the portable Lodestone. Wherever it stands, iron comes to it.',
  },
  hookwright: {
    name: 'Hookwright',
    role: 'Drags and tags',
    hp: 10,
    move: 4,
    iron: false,
    weight: 'rope',
    gear: 'hook',
    hat: 'hood',
    cloth: '#e0b23f',
    abilities: ['hook', 'tag', 'chisel', 'anchor'],
    blurb: 'Hooks a foe along a line, over pits if you like, and tags stone things so the magnet wants them too.',
  },
  slinger: {
    name: 'Slinger',
    role: 'Ranged stones',
    hp: 8,
    move: 4,
    iron: false,
    weight: 'leather',
    gear: 'sling',
    hat: 'band',
    cloth: '#d9643a',
    abilities: ['sling', 'lodeshot', 'hobble', 'spot'],
    blurb: 'Sling stones from the terraces. A lodeshot pellet makes its target iron for a round.',
  },
  mason: {
    name: 'Mason',
    role: 'Iron-shod wall',
    hp: 14,
    move: 3,
    iron: true,
    heavy: true,
    weight: 'iron',
    gear: 'slab',
    hat: 'helm',
    cloth: '#4f7fd0',
    abilities: ['maul', 'shove', 'rubble', 'brace'],
    blurb: 'Iron boots: the magnet pulls the Mason too, so brace or plan for it. Raises rubble to stop a slide.',
  },
};

export const CLASS_IDS = Object.keys(CLASSES);
export const CLASS_COUNT = CLASS_IDS.length;

/** Weight pips for the class card: 1 light (never pulled) to 3 iron (pulled, slides 1 less when heavy). */
export function weightPips(classId) {
  const cls = CLASSES[classId];
  if (cls.iron) return 3;
  return cls.weight === 'stone' ? 2 : 1;
}
