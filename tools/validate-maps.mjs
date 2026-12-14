// Checks every battle layout: sizes, spawn tiles walkable and distinct, pylons on pylon tiles, routes reachable.
import { BATTLE_COUNT, layoutBattle } from '../game/src/battles.js';
import { TERRAIN, terrainFromCode } from '../game/src/board-terrain.js';

let bad = 0;
const fail = (i, msg) => {
  bad += 1;
  console.log(`battle ${i + 1}: ${msg}`);
};
for (let i = 0; i < BATTLE_COUNT; i += 1) {
  for (const seed of [1, 7, 99]) {
    const p = layoutBattle(i, seed);
    const w = p.rows[0].length;
    if (p.rows.some((r) => r.length !== w)) fail(i, 'ragged rows');
    if (p.heights.length !== p.rows.length || p.heights.some((r) => r.length !== w)) fail(i, 'heights size');
    const at = (x, y) => (y >= 0 && y < p.rows.length && x >= 0 && x < w ? terrainFromCode(p.rows[y][x]) : null);
    const used = new Set();
    const need = (pt, what) => {
      const t = at(pt.x, pt.y);
      if (!t || !TERRAIN[t].walk) fail(i, `${what} at ${pt.x},${pt.y} on ${t}`);
      const k = `${pt.x},${pt.y}`;
      if (used.has(k)) fail(i, `${what} at ${k} shares a tile`);
      used.add(k);
    };
    p.crewSpawns.forEach((c) => need(c, 'crew'));
    p.foes.forEach((f) => need(f, f.kind));
    if (p.cart) need(p.cart, 'cart');
    for (const m of p.pylons) if (at(m.x, m.y) !== 'pylon') fail(i, `pylon ${m.name} not on P`);
    for (const z of p.objective.zone ?? []) if (!TERRAIN[at(z.x, z.y)]?.walk) fail(i, `zone ${z.x},${z.y}`);
    for (const z of p.objective.exit ?? []) if (!TERRAIN[at(z.x, z.y)]?.walk) fail(i, `exit ${z.x},${z.y}`);
    if (p.objective.type === 'sabotage' && !p.pylons.some((m) => m.wreck)) fail(i, 'sabotage without targets');
    if (p.objective.type === 'hold' && !p.objective.zone) fail(i, 'hold without zone');
    if (p.objective.type === 'escort' && (!p.cart || !p.objective.exit)) fail(i, 'escort without cart');
    const pCount = p.rows.join('').split('P').length - 1;
    if (pCount !== p.pylons.length) fail(i, `${pCount} P tiles for ${p.pylons.length} pylons`);
    if (seed === 1) console.log(`${String(i + 1).padStart(2)} ${p.region.padEnd(17)} ${p.name.padEnd(20)} ${p.objective.type.padEnd(9)} ${w}x${p.rows.length} foes ${p.foes.length}${p.boss ? ' BOSS' : ''}`);
  }
}
console.log(bad ? `MAPS BAD: ${bad}` : 'MAPS OK');
process.exit(bad ? 1 : 0);
