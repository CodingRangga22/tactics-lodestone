// LODESTONE boot and loop: screens (title, battle, result), input routing, the frame loop, and ?shot= scenes for screenshots.
// Load order puts the rule first: the magnet field, the slide resolver, the forecasts, the enemy brains.
import './magnet-field.js';
import './slide-resolver.js';
import './combat-forecast.js';
import './enemy-ai.js';
import { createBattle, DIFFICULTY_IDS } from './battle-state.js';
import { BATTLE_COUNT, layoutBattle } from './battles.js';
import { DEFAULT_CREW, currentBattlePlan, finishBattle, newCampaign } from './campaign.js';
import {
  cancel, chooseAbility, clickTile, confirmAbility, createSession, cycle, isBusy, requestEndTurn, undoMove, updateSession,
} from './battle-controller.js';
import { battleView } from './battle-view.js';
import { battleProjection, drawBattle } from './render-battle.js';
import { drawResult, drawTitle } from './render-screens.js';
import { pickTile } from './iso-projection.js';
import { LAYOUT } from './render-ui.js';
import { attachInput } from './input.js';
import { sfx, startDrone, toggleMute, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1 + Math.floor(Math.random() * 100000);

const game = {
  screen: 'title',
  campaign: newCampaign(seed),
  session: null,
  proj: null,
  regions: [],
  hitboxes: [],
  menuIndex: 0,
  resultIndex: 0,
  difficulty: 'journeyman',
  demo: null,
  time: 0,
};

function fitCanvas() {
  const dpr = shotName ? 1 : Math.min(2, window.devicePixelRatio || 1);
  canvas.width = LAYOUT.width * dpr;
  canvas.height = LAYOUT.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = Math.min(window.innerWidth / LAYOUT.width, window.innerHeight / LAYOUT.height);
  canvas.style.width = `${Math.floor(LAYOUT.width * scale)}px`;
  canvas.style.height = `${Math.floor(LAYOUT.height * scale)}px`;
}

function titleMenu() {
  const items = [{ label: 'NEW CAMPAIGN', sub: `${BATTLE_COUNT} battles`, action: () => startBattle(0) }];
  for (let i = 0; i < BATTLE_COUNT; i += 1) {
    const plan = layoutBattle(i, seed);
    items.push({ label: `BATTLE ${i + 1}: ${plan.name.toUpperCase()}`, sub: plan.objective.type.toUpperCase(), action: () => startBattle(i) });
  }
  return items;
}

function makeDemo() {
  const st = createBattle(layoutBattle(0, 3), DEFAULT_CREW, 3, 'journeyman');
  return st;
}

function startBattle(index) {
  game.campaign.battle = index;
  game.campaign.difficulty = game.difficulty;
  const plan = currentBattlePlan(game.campaign);
  const state = createBattle(plan, game.campaign.crew, game.campaign.seed + index, game.difficulty);
  game.session = createSession(state);
  game.session.ui.selected = state.units.find((u) => u.side === 'crew')?.id ?? null;
  game.proj = battleProjection(state);
  game.screen = 'battle';
  game.resultIndex = 0;
  startDrone();
  announce(`${plan.name}. ${plan.objective.text}.`);
}

function announce(text) {
  if (status) status.textContent = text;
}

function resultButtons() {
  const s = game.session;
  const won = s.state.outcome === 'won';
  const buttons = [];
  if (won && game.campaign.battle < BATTLE_COUNT - 1) buttons.push({ label: 'NEXT BATTLE', action: () => { finishBattle(game.campaign, 'won', s.state.stats); startBattle(game.campaign.battle); } });
  buttons.push({ label: won ? 'PLAY AGAIN' : 'RETRY', action: () => startBattle(game.campaign.battle) });
  buttons.push({ label: 'TITLE', action: () => { game.screen = 'title'; } });
  return buttons;
}

function showingResult() {
  const s = game.session;
  return game.screen === 'battle' && s && s.over && s.time - s.over.at > 1.0;
}

// ------------------------------------------------------------------ input

function runAction(action) {
  const s = game.session;
  if (action.type === 'menu') {
    game.menuIndex = action.index;
    titleMenu()[action.index].action();
  } else if (action.type === 'result') {
    resultButtons()[action.index].action();
  } else if (action.type === 'ability') {
    chooseAbility(s, action.id);
  } else if (action.type === 'undo') {
    undoMove(s);
  } else if (action.type === 'end') {
    requestEndTurn(s);
  } else if (action.type === 'select') {
    const u = s.state.units.find((v) => v.id === action.unitId);
    if (u) clickTile(s, u.x, u.y);
  }
}

function onPointer(x, y) {
  if (game.screen !== 'battle' || !game.session) return;
  const s = game.session;
  const t = pickTile(game.proj, (tx, ty) => s.state.tiles[ty * s.state.w + tx].h, x, y);
  const prev = s.ui.hover;
  s.ui.hover = t;
  if (t && (!prev || prev.x !== t.x || prev.y !== t.y)) s.ui.cursor = null;
}

function isTargetBox(box, targetKeys) {
  const u = game.session.state.units.find((v) => v.id === box.unitId);
  return !!u && targetKeys.has(`${u.x},${u.y}`);
}

function onClick(x, y) {
  unlockAudio();
  for (let i = game.regions.length - 1; i >= 0; i -= 1) {
    const r = game.regions[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      runAction(r.action);
      return;
    }
  }
  if (game.screen !== 'battle' || showingResult()) return;
  const s = game.session;
  // With an ability chosen, a figure that is a legal target wins over one standing in front of it.
  const targetKeys = s.ui.ability ? battleView(s).targetKeys : null;
  const hits = [];
  for (let i = game.hitboxes.length - 1; i >= 0; i -= 1) {
    const b = game.hitboxes[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) hits.push(b);
  }
  if (targetKeys) hits.sort((a, b) => Number(isTargetBox(b, targetKeys)) - Number(isTargetBox(a, targetKeys)));
  for (const b of hits) {
    const u = s.state.units.find((v) => v.id === b.unitId);
    if (u && !u.ko) {
      clickTile(s, u.x, u.y);
      return;
    }
  }
  const t = pickTile(game.proj, (tx, ty) => s.state.tiles[ty * s.state.w + tx].h, x, y);
  if (t) clickTile(s, t.x, t.y);
}

function moveCursor(s, dx, dy) {
  const ui = s.ui;
  const sel = ui.selected ? s.state.units.find((u) => u.id === ui.selected) : null;
  const from = ui.cursor ?? ui.hover ?? (sel ? { x: sel.x, y: sel.y } : { x: Math.floor(s.state.w / 2), y: Math.floor(s.state.h / 2) });
  const x = Math.max(0, Math.min(s.state.w - 1, from.x + dx));
  const y = Math.max(0, Math.min(s.state.h - 1, from.y + dy));
  ui.cursor = { x, y };
  ui.hover = { x, y };
  // With an ability chosen, landing on a legal target forecasts it at once.
  s.version += 1;
}

function onCommand(name) {
  unlockAudio();
  if (name === 'mute') {
    toggleMute();
    return;
  }
  if (game.screen === 'title') {
    const menu = titleMenu();
    if (name === 'up') game.menuIndex = (game.menuIndex + menu.length - 1) % menu.length;
    if (name === 'down') game.menuIndex = (game.menuIndex + 1) % menu.length;
    if (name === 'difficulty') game.difficulty = DIFFICULTY_IDS[(DIFFICULTY_IDS.indexOf(game.difficulty) + 1) % DIFFICULTY_IDS.length];
    if (name === 'confirm') menu[game.menuIndex].action();
    if (name === 'up' || name === 'down') sfx('click');
    return;
  }
  const s = game.session;
  if (showingResult()) {
    const buttons = resultButtons();
    if (name === 'left') game.resultIndex = (game.resultIndex + buttons.length - 1) % buttons.length;
    if (name === 'right') game.resultIndex = (game.resultIndex + 1) % buttons.length;
    if (name === 'confirm') buttons[Math.min(game.resultIndex, buttons.length - 1)].action();
    return;
  }
  if (!s || isBusy(s)) return;
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  if (dirs[name]) {
    moveCursor(s, ...dirs[name]);
    return;
  }
  if (name.startsWith('ability')) chooseAbility(s, Number(name.slice(7)) - 1);
  else if (name === 'cycle') cycle(s);
  else if (name === 'undo') undoMove(s);
  else if (name === 'end') requestEndTurn(s);
  else if (name === 'cancel') cancel(s);
  else if (name === 'confirm') {
    if (s.ui.confirmEnd) requestEndTurn(s);
    else if (s.ui.target && (!s.ui.cursor || (s.ui.cursor.x === s.ui.target.x && s.ui.cursor.y === s.ui.target.y))) confirmAbility(s);
    else if (s.ui.cursor) clickTile(s, s.ui.cursor.x, s.ui.cursor.y);
  }
}

// ------------------------------------------------------------------ frame

function render() {
  game.regions = [];
  game.hitboxes = [];
  ctx.clearRect(0, 0, LAYOUT.width, LAYOUT.height);
  if (game.screen === 'title') {
    if (!game.demo) game.demo = makeDemo();
    drawTitle(ctx, { demo: game.demo, time: game.time, menu: titleMenu(), menuIndex: game.menuIndex, difficulty: game.difficulty }, game.regions);
    return;
  }
  const s = game.session;
  const view = battleView(s);
  drawBattle(ctx, s, view, game.proj, game.regions, game.hitboxes);
  if (showingResult()) {
    game.regions = [];
    drawResult(ctx, { state: s.state, outcome: s.state.outcome, buttons: resultButtons(), index: game.resultIndex }, game.regions);
  }
}

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  game.time += dt;
  if (game.screen === 'battle' && game.session) updateSession(game.session, dt);
  render();
  requestAnimationFrame(frame);
}

function runShot(name) {
  const scene = stageShot(name, Number.isInteger(seedParam) ? seedParam : 1);
  if (scene.screen === 'battle') {
    game.session = scene.session;
    game.proj = battleProjection(scene.session.state);
    game.screen = 'battle';
  } else game.screen = 'title';
  game.time = 1.2;
  render();
  requestAnimationFrame(() => {
    render();
    window.__shotReady = true;
  });
}

/** Read-only snapshot for tools/playtest.mjs, which then plays with real key presses and clicks. */
window.__lodestone = {
  probe() {
    const s = game.session;
    const out = { screen: game.screen, result: showingResult(), regions: game.regions.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, action: r.action })) };
    if (game.screen !== 'battle' || !s) return out;
    const st = s.state;
    const view = battleView(s);
    const onScreen = (x, y) => {
      const c = game.proj.center(x, y, st.tiles[y * st.w + x].h);
      return { sx: c.sx, sy: c.sy };
    };
    const box = (id) => game.hitboxes.find((b) => b.unitId === id);
    return {
      ...out,
      busy: isBusy(s),
      phase: st.phase,
      round: st.round,
      outcome: st.outcome ?? null,
      ui: { selected: s.ui.selected, ability: s.ui.ability, target: s.ui.target, confirmEnd: !!s.ui.confirmEnd, cursor: s.ui.cursor },
      crew: st.units.filter((u) => u.side === 'crew' && !u.ko).map((u) => ({ id: u.id, x: u.x, y: u.y, acted: !!u.acted, moved: !!u.moved, box: box(u.id) ?? null })),
      foes: st.units.filter((u) => u.side === 'foe' && !u.ko).map((u) => ({ id: u.id, x: u.x, y: u.y, hp: u.hp, box: box(u.id) ?? null })),
      abilities: view.abilities.map((a) => ({ id: a.id, disabled: a.disabled })),
      targets: view.targets.map((t) => ({ x: t.x, y: t.y, unitId: t.unitId ?? null, ...onScreen(t.x, t.y), box: t.unitId ? box(t.unitId) ?? null : null })),
      reach: view.reach ? [...view.reach.keys()].map((k) => { const [x, y] = k.split(',').map(Number); return { x, y, ...onScreen(x, y) }; }) : [],
      forecast: view.forecast ? { kill: view.forecast.kill, chain: view.forecast.chain } : null,
      nan: st.units.some((u) => !Number.isFinite(u.hp) || !Number.isFinite(u.x) || !Number.isFinite(u.y)),
    };
  },
};

fitCanvas();
window.addEventListener('resize', fitCanvas);
attachInput(canvas, LAYOUT, { pointer: onPointer, click: onClick, command: onCommand });
if (shotName) runShot(shotName);
else requestAnimationFrame(frame);
