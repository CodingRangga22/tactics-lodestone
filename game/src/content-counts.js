// The honest content counts, read from the data tables, so the title, the strip, the codex and the README all agree.
import { ABILITY_COUNT } from './abilities.js';
import { DIFFICULTY_IDS } from './battle-state.js';
import { BATTLE_COUNT, REGION_COUNT } from './battles.js';
import { TERRAIN_COUNT } from './board-terrain.js';
import { CLASS_COUNT } from './classes.js';
import { BOSS_COUNT, ENEMY_COUNT } from './enemies.js';
import { OBJECTIVE_COUNT } from './objectives.js';
import { STATUS_COUNT } from './statuses.js';

export function contentCounts() {
  return {
    battles: BATTLE_COUNT,
    regions: REGION_COUNT,
    classes: CLASS_COUNT,
    abilities: ABILITY_COUNT,
    ironbound: ENEMY_COUNT,
    bosses: BOSS_COUNT,
    terrain: TERRAIN_COUNT,
    statuses: STATUS_COUNT,
    objectives: OBJECTIVE_COUNT,
    difficulties: DIFFICULTY_IDS.length,
  };
}

/** "24 BATTLES · 4 REGIONS · 10 CLASSES · ..." */
export function contentStrip() {
  const c = contentCounts();
  const parts = [`${c.battles} BATTLES`, `${c.regions} REGIONS`, `${c.classes} CLASSES`, `${c.abilities} ABILITIES`, `${c.ironbound} IRONBOUND`];
  if (c.bosses) parts.push(`${c.bosses} BOSSES`);
  parts.push(`${c.terrain} TERRAIN`, `${c.statuses} STATUSES`, `${c.objectives} OBJECTIVES`, `${c.difficulties} DIFFICULTIES`);
  return parts.join(' · ');
}
