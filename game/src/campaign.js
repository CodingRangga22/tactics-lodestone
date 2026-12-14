// The campaign: the ten Stonewrights, crew select, scrap upgrades, the route through 24 battles and what carries over.
import { ABILITIES } from './ability-data.js';
import { BATTLE_COUNT, BATTLES, layoutBattle } from './battles.js';
import { CLASSES } from './classes.js';

/** The ten Stonewrights, one of each class: the crew select draws from these. */
export const ROSTER = [
  { classId: 'foreman', name: 'Odile' },
  { classId: 'hookwright', name: 'Tamsin' },
  { classId: 'slinger', name: 'Mara' },
  { classId: 'mason', name: 'Brannoch' },
  { classId: 'quarrier', name: 'Ysolde' },
  { classId: 'plankwright', name: 'Corwin' },
  { classId: 'mender', name: 'Ebba' },
  { classId: 'coilwright', name: 'Fenn' },
  { classId: 'warden', name: 'Hale' },
  { classId: 'stoker', name: 'Rook' },
];

export const CREW_SIZE = 5;
/** The crew a new campaign suggests (and the autoplay bot plays): the Foreman always goes. */
export const DEFAULT_PICKS = ['foreman', 'hookwright', 'slinger', 'mason', 'mender'];
export const DEFAULT_CREW = DEFAULT_PICKS.map((id) => ({ ...ROSTER.find((r) => r.classId === id), bonus: {} }));

/** What scrap buys at camp, per Stonewright. `max`: how many times. */
export const UPGRADES = {
  hp:     { name: '+2 HP',          cost: 4, max: 3, desc: 'Thicker leathers: 2 more hit points.' },
  dmg:    { name: '+1 DAMAGE',      cost: 5, max: 2, desc: 'A better edge: every blow deals 1 more.' },
  move:   { name: '+1 MOVE',        cost: 6, max: 1, desc: 'Hobnailed boots: 1 more tile of movement.' },
  unlock: { name: 'UNLOCK ABILITY', cost: 6, max: 1, desc: "Learn the class's fifth ability." },
};
export const UPGRADE_IDS = Object.keys(UPGRADES);

export function newCampaign(seed, difficulty = 'journeyman', picks = DEFAULT_PICKS) {
  const crew = picks.map((id) => ({ ...ROSTER.find((r) => r.classId === id), bought: { hp: 0, dmg: 0, move: 0, unlock: 0 } }));
  return { seed, difficulty, battle: 0, reached: 0, crew, won: [], scrap: 0, skirmish: false };
}

/** A crew member's battle bonus from what was bought at camp. */
export function crewBonus(member) {
  const b = member.bought ?? {};
  const cls = CLASSES[member.classId];
  return {
    hp: (b.hp ?? 0) * 2,
    dmg: b.dmg ?? 0,
    move: b.move ?? 0,
    extra: b.unlock && cls.locked ? [cls.locked] : [],
  };
}

/** The crew as createBattle wants it: [{classId, name, bonus}]. */
export function battleCrew(campaign) {
  return campaign.crew.map((m) => ({ classId: m.classId, name: m.name, bonus: crewBonus(m) }));
}

/** Can this upgrade be bought for crew member `i` now? Returns '' or why not. */
export function upgradeBlocker(campaign, i, upId) {
  const m = campaign.crew[i];
  const up = UPGRADES[upId];
  if ((m.bought[upId] ?? 0) >= up.max) return 'maxed';
  if (upId === 'unlock' && !CLASSES[m.classId].locked) return 'none to learn';
  if (campaign.scrap < up.cost) return `needs ${up.cost} scrap`;
  return '';
}

export function buyUpgrade(campaign, i, upId) {
  if (upgradeBlocker(campaign, i, upId)) return false;
  campaign.scrap -= UPGRADES[upId].cost;
  campaign.crew[i].bought[upId] = (campaign.crew[i].bought[upId] ?? 0) + 1;
  return true;
}

/** The ability a member's unlock upgrade teaches, by name. */
export function lockedAbilityName(classId) {
  const id = CLASSES[classId].locked;
  return id ? ABILITIES[id].name : '';
}

/** The plan of the campaign's current battle. */
export function currentBattlePlan(campaign) {
  return layoutBattle(campaign.battle, campaign.seed + campaign.battle * 101);
}

/** May the route map start battle `index`? (Skirmish opens every battle.) */
export function battleOpen(campaign, index) {
  return campaign.skirmish || index <= campaign.reached;
}

/** Scrap a win earns: 3, 1 per Ironbound the field took, 5 more for a boss. */
export function scrapFor(index, stats) {
  return 3 + stats.pullKills + (BATTLES[index].boss ? 5 : 0);
}

/** Record a battle's result: a first win moves the route on and pays scrap. */
export function finishBattle(campaign, outcome, stats) {
  if (outcome !== 'won') return 0;
  const first = !campaign.won.includes(campaign.battle);
  const earned = first ? scrapFor(campaign.battle, stats) : 1;
  campaign.scrap += earned;
  if (first) campaign.won.push(campaign.battle);
  campaign.reached = Math.max(campaign.reached, Math.min(campaign.battle + 1, BATTLE_COUNT - 1));
  if (campaign.battle < BATTLE_COUNT - 1) campaign.battle += 1;
  return earned;
}
