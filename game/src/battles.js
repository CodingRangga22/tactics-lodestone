// The battle templates (hand-tuned maps, foes, pylons and objectives) and the builder that lays one out for a seed.

/**
 * rows: terrain codes (see board-terrain.js); heights: one digit 0-3 per tile. crew: spawn tiles in
 * crew order. foes: {kind, x, y}. pylons: {name, x, y, active}. objective: {type, text, maxRounds}.
 */
export const BATTLE_TEMPLATES = [
  {
    id: 'sunstep',
    name: 'Sunstep Quarry',
    region: 'Sunstep Quarry',
    objective: { type: 'rout', text: 'Rout the Ironbound raiders', maxRounds: 12 },
    rows: [
      ',,.#....~~',
      ',....,..~~',
      '..,...^.-~',
      '...oo.....',
      '.#.oo..#..',
      '......oo..',
      '.,....oo.,',
      '..,.......',
      '.....,..P.',
      '..,.....,.',
    ],
    heights: [
      '2222221100',
      '2222221100',
      '1111111110',
      '1111111111',
      '1111111111',
      '1111111111',
      '1111111111',
      '2221111111',
      '2221111111',
      '2221111111',
    ],
    crew: [{ x: 2, y: 8 }, { x: 1, y: 7 }, { x: 0, y: 9 }, { x: 4, y: 9 }, { x: 3, y: 7 }],
    foes: [
      { kind: 'rivet_hound', x: 2, y: 1 },
      { kind: 'rivet_hound', x: 6, y: 1 },
      { kind: 'ironbound_knight', x: 4, y: 0 },
      { kind: 'clank_crawler', x: 7, y: 2 },
      { kind: 'iron_golem', x: 5, y: 2 },
    ],
    pylons: [{ name: 'SUNSTEP PYLON', x: 8, y: 8, active: true }],
  },
  {
    id: 'copperwake',
    name: 'Copperwake Docks',
    region: 'Copperwake Docks',
    objective: { type: 'survive', text: 'Hold the dock lift until the end of round 7', maxRounds: 7 },
    rows: [
      '~~~~~..,..~',
      '~~--~...*.~',
      '~-..~.#**.~',
      '....=.....-',
      '.P..=..^^..',
      '....=......',
      '~-..~...c.P',
      '~~-.~,....~',
      '~~~~~..,.~~',
    ],
    heights: [
      '00000112210',
      '00110112220',
      '01110112220',
      '11110111111',
      '11110111111',
      '11110111111',
      '01110111111',
      '00110111110',
      '00000111100',
    ],
    crew: [{ x: 2, y: 4 }, { x: 2, y: 3 }, { x: 0, y: 3 }, { x: 3, y: 5 }, { x: 2, y: 6 }],
    foes: [
      { kind: 'rivet_hound', x: 7, y: 3 },
      { kind: 'rivet_hound', x: 8, y: 7 },
      { kind: 'ironbound_knight', x: 9, y: 4 },
      { kind: 'ironbound_knight', x: 6, y: 6 },
      { kind: 'clank_crawler', x: 9, y: 2 },
      { kind: 'iron_golem', x: 7, y: 5 },
    ],
    pylons: [
      { name: 'DOCK PYLON', x: 1, y: 4, active: true },
      { name: 'CRANE PYLON', x: 10, y: 6, active: false },
    ],
  },
];

export const BATTLE_COUNT = BATTLE_TEMPLATES.length;

/** Lay out battle number `index` (0-based) for `seed`: a plain plan createBattle can read. */
export function layoutBattle(index, seed = 1) {
  const t = BATTLE_TEMPLATES[index % BATTLE_TEMPLATES.length];
  return {
    id: t.id,
    index,
    of: BATTLE_COUNT,
    name: t.name,
    region: t.region,
    objective: { ...t.objective },
    rows: [...t.rows],
    heights: [...t.heights],
    crewSpawns: t.crew.map((c) => ({ ...c })),
    foes: t.foes.map((f) => ({ ...f })),
    pylons: t.pylons.map((p) => ({ ...p })),
    seed,
  };
}
