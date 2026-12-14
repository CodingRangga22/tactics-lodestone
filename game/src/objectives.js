// The six battle objectives: what wins and loses each, the ore cart that rolls itself, wrecking pylons and the panel line.
import { addLog } from './battle-state.js';
import { manhattan, setTerrain } from './board-terrain.js';
import { reachableTiles } from './pathfinding.js';
import { liveUnits } from './units.js';

/**
 * rout: every Ironbound down. hold: a Stonewright on the marked ground at the end of `need` rounds.
 * escort: the iron-wheeled ore cart rolls 2 tiles a round toward the exit; get it there (the magnet
 * pulls it too). forge: the boss cannot be beaten down below 1 HP, only melted in a forge.
 * survive: last until the round limit. sabotage: wreck every enemy pylon (a melee blow or a Throw Switch).
 */
export const OBJECTIVES = {
  rout:     { name: 'Rout',     short: 'ROUT',     blurb: 'Knock out every Ironbound before the rounds run out.' },
  hold:     { name: 'Hold',     short: 'HOLD',     blurb: 'Keep a Stonewright on the marked ground at the end of enough rounds.' },
  escort:   { name: 'Escort',   short: 'ESCORT',   blurb: 'The ore cart rolls itself toward the exit; its iron wheels feel the magnet too.' },
  forge:    { name: 'Forge',    short: 'FORGE',    blurb: 'The boss shrugs off blows at 1 HP: pull it into a forge and it melts.' },
  survive:  { name: 'Survive',  short: 'SURVIVE',  blurb: 'Keep one Stonewright standing until the last round ends.' },
  sabotage: { name: 'Sabotage', short: 'SABOTAGE', blurb: 'Wreck every enemy pylon: a melee blow beside it, or a Throw Switch.' },
};
export const OBJECTIVE_IDS = Object.keys(OBJECTIVES);
export const OBJECTIVE_COUNT = OBJECTIVE_IDS.length;

const onZone = (obj, x, y) => (obj.zone ?? []).some((z) => z.x === x && z.y === y);

/** The ore cart (escort battles), or null. */
export function cartOf(state) {
  return state.units.find((u) => u.side === 'cart') ?? null;
}

/** Does a Stonewright stand on the hold ground? */
export function zoneHeld(state) {
  return liveUnits(state, 'crew').some((u) => onZone(state.objective, u.x, u.y));
}

/** The escort cart rolls up to 2 tiles along the ground toward the exit, before the pull. */
export function rollCart(state) {
  const cart = cartOf(state);
  if (!cart || cart.ko) return null;
  const exit = state.objective.exit;
  const reach = reachableTiles(state, cart, 2);
  let best = null;
  for (const node of reach.values()) {
    const d = Math.min(...exit.map((e) => manhattan(node.x, node.y, e.x, e.y)));
    const score = d * 10 + node.cost;
    if (!best || score < best.score) best = { score, node };
  }
  if (!best || (best.node.x === cart.x && best.node.y === cart.y)) {
    addLog(state, 'The ORE CART is blocked', 'info');
    return null;
  }
  const from = { x: cart.x, y: cart.y };
  const path = [];
  for (let n = best.node; n && n.prev; n = n.prev) path.unshift({ x: n.x, y: n.y });
  cart.x = best.node.x;
  cart.y = best.node.y;
  addLog(state, `The ORE CART rolls ${path.length}`, 'info');
  return { type: 'walk', unit: cart.id, from, path };
}

/** A Throw Switch or a melee blow on an enemy pylon: it is wrecked and leaves rubble. Returns the log line. */
export function wreckPylon(state, magnet) {
  state.magnets = state.magnets.filter((m) => m !== magnet);
  setTerrain(state, magnet.x, magnet.y, 'rubble');
  state.objective.wrecked = (state.objective.wrecked ?? 0) + 1;
  return `${magnet.name} WRECKED (${state.objective.wrecked}/${state.objective.targets})`;
}

/** The end-of-round bookkeeping of an objective (hold counts a round held). */
export function tallyRound(state) {
  const obj = state.objective;
  if (obj.type === 'hold' && zoneHeld(state)) {
    obj.held = (obj.held ?? 0) + 1;
    addLog(state, `GROUND HELD ${obj.held}/${obj.need}`, 'good');
  }
}

/** 'won', 'lost' or null. `roundEnding`: called after the statuses tick. */
export function judgeObjective(state, roundEnding) {
  const obj = state.objective;
  const crew = liveUnits(state, 'crew');
  const foes = liveUnits(state, 'foe');
  if (crew.length === 0) return 'lost';
  const cart = cartOf(state);
  switch (obj.type) {
    case 'rout':
      if (foes.length === 0) return 'won';
      break;
    case 'hold':
      if ((obj.held ?? 0) >= obj.need) return 'won';
      break;
    case 'escort':
      if (!cart || cart.ko) return 'lost';
      if (obj.exit.some((e) => e.x === cart.x && e.y === cart.y)) return 'won';
      break;
    case 'forge':
    case 'boss':
      if (!foes.some((f) => f.boss)) return 'won';
      break;
    case 'survive':
      if (foes.length === 0) return 'won';
      if (roundEnding && state.round >= obj.maxRounds) return 'won';
      break;
    case 'sabotage':
      if ((obj.wrecked ?? 0) >= obj.targets) return 'won';
      break;
    default:
      break;
  }
  if (roundEnding && state.round >= obj.maxRounds) return 'lost';
  return null;
}

const WIN_TEXT = {
  rout: 'the Ironbound are routed', hold: 'the ground is held', escort: 'the ore cart is through',
  forge: 'the boss melts in its own forge', boss: 'the boss is down', survive: 'the crew outlasted them',
  sabotage: 'their pylons are scrap',
};

export function outcomeLine(state, outcome) {
  const obj = state.objective;
  if (outcome === 'won') return `VICTORY: ${WIN_TEXT[obj.type] ?? 'the field is yours'}`;
  if (obj.type === 'escort' && (!cartOf(state) || cartOf(state).ko)) return 'DEFEAT: the ore cart is lost';
  if (liveUnits(state, 'crew').length === 0) return 'DEFEAT: the crew is down';
  return 'DEFEAT: out of rounds';
}

/** The objective box's second line: progress in plain numbers. */
export function objectiveProgress(state) {
  const obj = state.objective;
  const foes = liveUnits(state, 'foe').length;
  const cart = cartOf(state);
  switch (obj.type) {
    case 'hold': return `Held ${obj.held ?? 0}/${obj.need} · ${zoneHeld(state) ? 'ON THE GROUND' : 'ground empty'}`;
    case 'escort': return cart && !cart.ko ? `Cart ${cart.hp} HP · ${Math.min(...obj.exit.map((e) => manhattan(cart.x, cart.y, e.x, e.y)))} tiles to go` : 'Cart lost';
    case 'forge': return `Melt the boss · ${foes} Ironbound left`;
    case 'survive': return `Hold to round ${obj.maxRounds} · ${foes} foes`;
    case 'sabotage': return `Pylons wrecked ${obj.wrecked ?? 0}/${obj.targets}`;
    default: return `${foes} Ironbound left · by round ${obj.maxRounds}`;
  }
}

/** Tiles the board tints for this objective: the hold ground or the cart's exit. */
export function objectiveTiles(state) {
  const obj = state.objective;
  if (obj.type === 'hold') return obj.zone ?? [];
  if (obj.type === 'escort') return obj.exit ?? [];
  return [];
}
