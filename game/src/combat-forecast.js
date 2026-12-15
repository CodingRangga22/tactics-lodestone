// Live forecasts: play a planned action and the end-of-round pull on copies of the board to get DMG, HIT%, KILL% and the chain.
import { ABILITIES, applyAbility } from './abilities.js';
import { cloneState } from './battle-state.js';
import { damageRange, hitChance, killShare } from './combat-math.js';
import { ENEMIES } from './enemies.js';
import { isLethal, resolvePull } from './slide-resolver.js';
import { unitById, unitLabel } from './units.js';

/** The pull as it would happen if the crew ended its turn now: {sim, events}. */
export function forecastPull(state) {
  const sim = cloneState(state);
  const events = resolvePull(sim);
  return { sim, events };
}

const END_SHORT = {
  pit: 'INTO PIT',
  sink: 'INTO DEEP WATER',
  forge: 'INTO THE FORGE',
  crash: 'INTO A CRASH',
  wall: 'INTO A WALL',
  ledge: 'INTO A LEDGE',
  sand: 'INTO SAND',
  ko: 'KO',
  brink: 'TO THE BRINK',
  rim: '',
  free: '',
};

/** "PULLED 2 INTO PIT" for one slide event. */
export function slidePhrase(ev) {
  const verb = ev.cause === 'repel' ? 'REPELLED' : ev.cause === 'hook' ? 'HOOKED' : ev.cause === 'shove' ? 'SHOVED' : 'PULLED';
  let tail = END_SHORT[ev.end] ?? '';
  if (ev.ko && !['pit', 'sink', 'ko'].includes(ev.end)) tail = `${tail} (KO)`.trim();
  const n = ev.path.length;
  return `${verb}${n ? ' ' + n : ''}${tail ? ' ' + tail : ''}`;
}

/** Foe KOs among slide events (the slider and anyone it crashed into). */
export function slideKills(sim, events) {
  let kills = 0;
  for (const ev of events) {
    if (isLethal(ev) && unitById(sim, ev.unit).side === 'foe') kills += 1;
    for (const h of ev.hurts) if (h.id !== ev.unit && h.ko && unitById(sim, h.id).side === 'foe') kills += 1;
  }
  return kills;
}

function playOutcome(state, userId, abId, target, force) {
  const sim = cloneState(state);
  const result = applyAbility(sim, unitById(sim, userId), abId, target, force);
  const pull = resolvePull(sim);
  return { sim, result, pull };
}

/**
 * Everything the forecast shows for `userId` using `abId` on `target`:
 * big numbers, itemised breakdown, KILL% over every roll, the chain the pull makes of it, the
 * counter, the board bubble, and the board after (for slide arrows and the enemy intents).
 */
export function forecastAction(state, userId, abId, target) {
  const ab = ABILITIES[abId];
  const user = unitById(state, userId);
  const victim = target.unitId ? unitById(state, target.unitId) : null;
  const hit = ab.hit && victim ? hitChance(state, user, ab, victim) : { chance: 100, parts: [] };
  const dmg = ab.dmg && victim ? damageRange(state, user, ab, victim) : { min: 0, max: 0, parts: [] };

  // KILL%: weigh every outcome (each damage roll and the miss) by its chance, then let the pull play.
  const outcomes = [];
  if (ab.hit && victim && hit.chance < 100) outcomes.push({ p: 1 - hit.chance / 100, force: { hit: false } });
  const pHit = ab.hit && victim ? hit.chance / 100 : 1;
  if (ab.dmg && victim) {
    const n = dmg.max - dmg.min + 1;
    for (let d = dmg.min; d <= dmg.max; d += 1) outcomes.push({ p: pHit / n, force: { hit: true, dmg: d } });
  } else outcomes.push({ p: pHit, force: { hit: true } });
  let kill = 0;
  let pullKoExpected = 0;
  for (const o of outcomes) {
    const play = playOutcome(state, userId, abId, target, o.force);
    if (victim && unitById(play.sim, victim.id).ko) kill += o.p;
    pullKoExpected += o.p * slideKills(play.sim, play.pull);
  }

  // The chain line plays the likely case: a hit for the middle damage.
  const mid = Math.round((dmg.min + dmg.max) / 2);
  const main = playOutcome(state, userId, abId, target, { hit: true, dmg: mid });
  const chain = [];
  const now = main.result;
  if (ab.dmg && victim) chain.push(`-${mid} NOW${unitById(main.sim, victim.id).ko && !main.pull.some((e) => e.unit === victim.id) ? ' (KO)' : ''}`);
  else chain.push(`${ab.name.toUpperCase()} NOW`);
  for (const ev of now.events) if (ev.type === 'slide') chain.push(`${unitLabel(unitById(main.sim, ev.event.unit))} ${slidePhrase(ev.event)}`);
  const pullKills = slideKills(main.sim, main.pull);
  const victimSlide = victim ? main.pull.find((e) => e.unit === victim.id) : null;
  const lethal = main.pull.filter((e) => e !== victimSlide && (isLethal(e) || e.end === 'crash'));
  if (victimSlide || lethal.length) chain.push('END OF ROUND PULL');
  if (victimSlide) chain.push(`${unitLabel(victim)} ${slidePhrase(victimSlide)}`);
  for (const ev of lethal.slice(0, 2)) chain.push(`${unitLabel(unitById(main.sim, ev.unit))} ${slidePhrase(ev)}`);
  if (lethal.length > 2) chain.push(`+${lethal.length - 2} MORE`);
  if (chain.length === 1 && main.pull.length === 0) chain.push('NO IRON MOVES');

  let counter = 'COUNTER: none';
  if (ab.kind === 'strike' && !ab.ranged && victim && victim.side === 'foe') {
    const c = ENEMIES[victim.kind]?.counter ?? 0;
    counter = c > 0 ? `COUNTER: ${unitLabel(victim)} strikes back -${c} if it survives` : `COUNTER: ${unitLabel(victim)} cannot strike back`;
  } else if (ab.ranged) counter = 'COUNTER: none at range';

  const bubbleMain = ab.dmg && victim ? `-${mid} · ${hit.chance}%` : `${ab.name.toUpperCase()} · ${hit.chance}%`;
  let bubbleThen = '';
  if (victim && unitById(main.sim, victim.id).ko && !victimSlide) bubbleThen = 'KO';
  else if (victimSlide) bubbleThen = `then ${slidePhrase(victimSlide)}`;
  else if (!victim && pullKills > 0) bubbleThen = `then ${pullKills} IRON KO`;

  const big = ab.dmg && victim
    ? [
        { label: 'DMG', value: dmg.min === dmg.max ? `${dmg.min}` : `${dmg.min}-${dmg.max}` },
        { label: 'HIT', value: `${hit.chance}%` },
        { label: 'KILL', value: `${Math.round(kill * 100)}%` },
      ]
    : victim
      ? [
          { label: 'EFFECT', value: ab.status ? ab.status.id.slice(0, 6).toUpperCase() : ab.kind.toUpperCase() },
          { label: 'HIT', value: `${hit.chance}%` },
          { label: 'KILL', value: `${Math.round(kill * 100)}%` },
        ]
      : [
          { label: 'IRON MOVED', value: `${main.pull.length}` },
          { label: 'SURE', value: '100%' },
          { label: 'PULL KO', value: `${pullKills}` },
        ];

  return {
    abId,
    abName: ab.name,
    target,
    victimLabel: victim ? unitLabel(victim) : '',
    midDmg: ab.dmg && victim ? mid : 0,
    hit: hit.chance,
    hitParts: hit.parts,
    dmgMin: dmg.min,
    dmgMax: dmg.max,
    dmgParts: dmg.parts,
    kill: Math.round(kill * 100),
    pullKoExpected,
    big,
    chain: chain.join(' -> '),
    counter,
    bubble: { main: bubbleMain, then: bubbleThen },
    sim: main.sim,
    pull: main.pull,
    nowEvents: now.events,
  };
}
