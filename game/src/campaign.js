// The campaign: the Stonewright roster, the order of battles and what carries over between them.
import { BATTLE_COUNT, layoutBattle } from './battles.js';

/** The starting crew, in spawn order: who they are and what they do. */
export const DEFAULT_CREW = [
  { classId: 'foreman', name: 'Odile' },
  { classId: 'hookwright', name: 'Tamsin' },
  { classId: 'slinger', name: 'Mara' },
  { classId: 'mason', name: 'Brannoch' },
  { classId: 'slinger', name: 'Pell' },
];

export function newCampaign(seed, difficulty = 'journeyman') {
  return { seed, difficulty, battle: 0, crew: DEFAULT_CREW.map((c) => ({ ...c, bonus: {} })), won: [], scrap: 0 };
}

/** The plan of the campaign's current battle. */
export function currentBattlePlan(campaign) {
  return layoutBattle(campaign.battle, campaign.seed + campaign.battle * 101);
}

/** Record a battle's result: a win moves the route on. */
export function finishBattle(campaign, outcome, stats) {
  if (outcome === 'won') {
    campaign.won.push(campaign.battle);
    campaign.scrap += 3 + stats.pullKills;
    campaign.battle = Math.min(campaign.battle + 1, BATTLE_COUNT - 1);
  }
  return campaign;
}
