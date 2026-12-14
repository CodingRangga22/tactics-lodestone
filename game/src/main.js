// LODESTONE boot and loop: screens (title, battle, result), input routing, the frame loop, and ?shot= scenes for screenshots.
// Load order puts the rule first: the magnet field, the slide resolver, the forecasts, the enemy brains.
import './magnet-field.js';
import './slide-resolver.js';
import './combat-forecast.js';
import './enemy-ai.js';
import { createBattle, DIFFICULTY_IDS } from './battle-state.js';
import { BATTLE_COUNT, battleName, layoutBattle } from './battles.js';
import {
  CREW_SIZE, DEFAULT_CREW, DEFAULT_PICKS, ROSTER, UPGRADE_IDS, battleCrew, battleOpen, buyUpgrade, currentBattlePlan, finishBattle, newCampaign,
} from './campaign.js';
import {
  cancel, chooseAbility, clickTile, confirmAbility, createSession, cycle, isBusy, requestEndTurn, undoMove, updateSession,
} from './battle-controller.js';
import { battleView } from './battle-view.js';
import { battleProjection, drawBattle } from './render-battle.js';
import { drawResult, drawTitle } from './render-screens.js';
import { drawCrewSelect, drawRoute, upgradeFocus } from './render-menus.js';
import { CODEX_TABS, drawCodex, drawHowTo } from './render-codex.js';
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
  started: false,
  crewPick: { picks: [...DEFAULT_PICKS], cursor: ROSTER.length },
  route: { selected: 0, focus: 0 },
  codex: { tab: 0, entry: 0 },
  lastEarned: 0,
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
  const items = [];
  if (game.started) items.push({ label: 'CONTINUE', sub: `battle ${game.campaign.battle + 1} of ${BATTLE_COUNT}`, action: () => openRoute(false) });
  items.push({ label: 'NEW CAMPAIGN', sub: `${BATTLE_COUNT} battles · 4 regions`, action: () => openCrewSelect() });
  items.push({ label: 'SKIRMISH', sub: 'any battle, any crew', action: () => openRoute(true) });
  items.push({ label: 'HOW TO PLAY', sub: 'in three pictures', action: () => { game.screen = 'howto'; } });
  items.push({ label: 'CODEX', sub: 'classes, Ironbound, terrain', action: () => { game.screen = 'codex'; } });
  items.push({ label: `DIFFICULTY: ${game.difficulty.toUpperCase()}`, sub: 'D or Enter to change', action: () => cycleDifficulty() });
  return items;
}

function cycleDifficulty() {
  game.difficulty = DIFFICULTY_IDS[(DIFFICULTY_IDS.indexOf(game.difficulty) + 1) % DIFFICULTY_IDS.length];
  sfx('click');
}

function openCrewSelect() {
  game.crewPick = { picks: [...DEFAULT_PICKS], cursor: ROSTER.length };
  game.screen = 'crew';
}

/** The route map. `skirmish`: every battle open, with the current crew (or the default one). */
function openRoute(skirmish) {
  if (skirmish && !game.started) {
    game.campaign = newCampaign(seed, game.difficulty);
  }
  game.campaign.skirmish = skirmish;
  game.route = { selected: Math.min(game.campaign.battle, BATTLE_COUNT - 1), focus: 0 };
  game.screen = 'route';
}

function togglePick(i) {
  const id = ROSTER[i].classId;
  const picks = game.crewPick.picks;
  if (id === 'foreman') return;
  if (picks.includes(id)) picks.splice(picks.indexOf(id), 1);
  else if (picks.length < CREW_SIZE) picks.push(id);
  sfx('click');
}

function beginCampaign() {
  if (game.crewPick.picks.length !== CREW_SIZE) return;
  const order = ROSTER.map((r) => r.classId).filter((id) => game.crewPick.picks.includes(id));
  game.campaign = newCampaign(seed, game.difficulty, order);
  game.started = true;
  openRoute(false);
}

function routeFocusCount() {
  return 1 + game.campaign.crew.length * UPGRADE_IDS.length;
}

function routeActivate(focus) {
  if (focus === 0) {
    if (battleOpen(game.campaign, game.route.selected)) startBattle(game.route.selected);
    return;
  }
  const k = focus - 1;
  const member = Math.floor(k / UPGRADE_IDS.length);
  if (buyUpgrade(game.campaign, member, UPGRADE_IDS[k % UPGRADE_IDS.length])) sfx('click');
}

function makeDemo() {
  const st = createBattle(layoutBattle(0, 3), DEFAULT_CREW, 3, 'journeyman');
  return st;
}

function startBattle(index) {
  game.campaign.battle = index;
  game.campaign.difficulty = game.difficulty;
  const plan = currentBattlePlan(game.campaign);
  const state = createBattle(plan, battleCrew(game.campaign), game.campaign.seed + index, game.difficulty);
  game.session = createSession(state);
  game.session.ui.selected = state.units.find((u) => u.side === 'crew')?.id ?? null;
  game.proj = battleProjection(state);
  game.screen = 'battle';
  game.resultIndex = 0;
  startDrone();
  announce(`Battle ${index + 1}, ${battleName(index)}. ${plan.objective.text}.`);
}

function announce(text) {
  if (status) status.textContent = text;
}

function resultButtons() {
  const s = game.session;
  const won = s.state.outcome === 'won';
  const buttons = [];
  const settle = () => {
    if (s.settled) return;
    s.settled = true;
    game.lastEarned = finishBattle(game.campaign, s.state.outcome, s.state.stats);
  };
  if (won) buttons.push({ label: 'TO THE CAMP', action: () => { settle(); openRoute(game.campaign.skirmish); } });
  buttons.push({ label: won ? 'PLAY AGAIN' : 'RETRY', action: () => { startBattle(game.campaign.battle); } });
  if (!won) buttons.push({ label: 'ROUTE MAP', action: () => openRoute(game.campaign.skirmish) });
  buttons.push({ label: 'TITLE', action: () => { if (won) settle(); game.screen = 'title'; } });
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
  } else if (action.type === 'pick') {
    game.crewPick.cursor = action.index;
    togglePick(action.index);
  } else if (action.type === 'begin') {
    beginCampaign();
  } else if (action.type === 'node') {
    game.route.selected = action.index;
    game.route.focus = 0;
    sfx('click');
  } else if (action.type === 'fight') {
    routeActivate(0);
  } else if (action.type === 'upgrade') {
    const focus = upgradeFocus(action.member, UPGRADE_IDS.indexOf(action.up));
    game.route.focus = focus;
    routeActivate(focus);
  } else if (action.type === 'back') {
    game.screen = 'title';
  } else if (action.type === 'codexTab') {
    game.codex = { tab: action.index, entry: 0 };
  } else if (action.type === 'codexEntry') {
    game.codex.entry = action.index;
  } else if (action.type === 'result') {
    resultButtons()[action.index].action();
  } else if (action.type === 'ability') {
    chooseAbility(s, action.id);
  } else if (action.type === 'undo') {
    undoMove(s);
  } else if (action.type === 'end') {
    requestEndTurn(s);
  } else if (action.type === 'legend') {
    toggleLegend(s);
  } else if (action.type === 'select') {
    const u = s.state.units.find((v) => v.id === action.unitId);
    if (u) clickTile(s, u.x, u.y);
  }
}

/** The terrain key in the right panel opens and closes (it never covers the board). */
function toggleLegend(s) {
  s.ui.legendOpen = !s.ui.legendOpen;
  s.version += 1;
  sfx('click');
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
  else {
    // Nothing chosen: a crew member still to act wins over a figure standing in front of them.
    const ready = (b) => {
      const u = s.state.units.find((v) => v.id === b.unitId);
      return !!u && u.side === 'crew' && !u.acted && !u.ko;
    };
    hits.sort((a, b) => Number(ready(b)) - Number(ready(a)));
  }
  // A legal target tile (ground, a pylon) under a figure that is not a target: the tile wins.
  if (targetKeys && !hits.some((b) => isTargetBox(b, targetKeys))) {
    const t = pickTile(game.proj, (tx, ty) => s.state.tiles[ty * s.state.w + tx].h, x, y, targetKeys);
    if (t && targetKeys.has(`${t.x},${t.y}`)) {
      clickTile(s, t.x, t.y);
      return;
    }
  }
  for (const b of hits) {
    const u = s.state.units.find((v) => v.id === b.unitId);
    if (u && !u.ko) {
      clickTile(s, u.x, u.y);
      return;
    }
  }
  // With nothing chosen, prefer the tiles the selected unit can walk to.
  const reach = !targetKeys && s.ui.selected ? battleView(s).reach : null;
  const t = pickTile(game.proj, (tx, ty) => s.state.tiles[ty * s.state.w + tx].h, x, y, targetKeys ?? (reach ? new Set(reach.keys()) : null));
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
    game.menuIndex = Math.min(game.menuIndex, menu.length - 1);
    if (name === 'up') game.menuIndex = (game.menuIndex + menu.length - 1) % menu.length;
    if (name === 'down') game.menuIndex = (game.menuIndex + 1) % menu.length;
    if (name === 'difficulty') cycleDifficulty();
    if (name === 'confirm') menu[game.menuIndex].action();
    if (name === 'up' || name === 'down') sfx('click');
    return;
  }
  if (game.screen === 'crew') {
    const c = game.crewPick;
    const n = ROSTER.length;
    if (name === 'cancel') game.screen = 'title';
    if (name === 'left') c.cursor = c.cursor === n ? n - 1 : (c.cursor + n - 1) % n;
    if (name === 'right') c.cursor = c.cursor === n ? 0 : (c.cursor + 1) % n;
    if (name === 'up') c.cursor = c.cursor === n ? 5 : c.cursor >= 5 ? c.cursor - 5 : n;
    if (name === 'down') c.cursor = c.cursor === n ? 0 : c.cursor < 5 ? c.cursor + 5 : n;
    if (name === 'confirm') {
      if (c.cursor === n) beginCampaign();
      else togglePick(c.cursor);
    }
    return;
  }
  if (game.screen === 'route') {
    const r = game.route;
    if (name === 'cancel') game.screen = 'title';
    if (name === 'left') r.selected = (r.selected + BATTLE_COUNT - 1) % BATTLE_COUNT;
    if (name === 'right') r.selected = (r.selected + 1) % BATTLE_COUNT;
    if (name === 'up') r.focus = (r.focus + routeFocusCount() - 1) % routeFocusCount();
    if (name === 'down') r.focus = (r.focus + 1) % routeFocusCount();
    if (name === 'confirm') routeActivate(r.focus);
    if (['left', 'right', 'up', 'down'].includes(name)) sfx('click');
    return;
  }
  if (game.screen === 'howto') {
    if (name === 'cancel' || name === 'confirm') game.screen = 'title';
    return;
  }
  if (game.screen === 'codex') {
    const cx = game.codex;
    const len = CODEX_TABS[cx.tab].ids.length;
    if (name === 'cancel' || name === 'confirm') game.screen = 'title';
    if (name === 'left') game.codex = { tab: (cx.tab + CODEX_TABS.length - 1) % CODEX_TABS.length, entry: 0 };
    if (name === 'right') game.codex = { tab: (cx.tab + 1) % CODEX_TABS.length, entry: 0 };
    if (name === 'up') cx.entry = (cx.entry + len - 1) % len;
    if (name === 'down') cx.entry = (cx.entry + 1) % len;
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
  if (name === 'legend' && s) {
    toggleLegend(s);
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
  if (game.screen === 'crew') {
    drawCrewSelect(ctx, { ...game.crewPick, time: game.time }, game.regions);
    return;
  }
  if (game.screen === 'route') {
    drawRoute(ctx, { campaign: game.campaign, ...game.route, difficulty: game.difficulty, time: game.time, earned: game.lastEarned }, game.regions);
    return;
  }
  if (game.screen === 'howto') {
    drawHowTo(ctx, { time: game.time }, game.regions);
    return;
  }
  if (game.screen === 'codex') {
    drawCodex(ctx, { ...game.codex, time: game.time }, game.regions);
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
  }
  if (scene.campaign) {
    game.campaign = scene.campaign;
    game.started = true;
  }
  if (scene.route) game.route = scene.route;
  if (scene.crewPick) game.crewPick = scene.crewPick;
  if (scene.codex) game.codex = scene.codex;
  game.screen = scene.screen;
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
