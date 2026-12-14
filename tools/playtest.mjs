// Hands-on QA: plays whole battles in headless Chrome by keyboard only, then by mouse only, with real key and pointer events.
// Fails on console errors, NaN, a turn that never comes back, or an attack that cannot be confirmed.
// Usage: node tools/playtest.mjs [keyboard|mouse|both] [battle index or all]
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(root, 'game');
const mode = process.argv[2] ?? 'both';
const which = process.argv[3] ?? 'all';
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 8766;
const DEBUG_PORT = 9334;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(gameDir, p));
  if (!file.startsWith(gameDir) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${join(process.env.TEMP ?? root, `lodestone-play-${process.pid}`)}`,
  '--window-size=1280,800', '--force-device-scale-factor=1', '--mute-audio', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 80 && !targets; i += 1) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
  } catch {
    await sleep(150);
  }
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let nextId = 1;
const pending = new Map();
const errors = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise((r) => {
  const id = nextId++;
  pending.set(id, r);
  ws.send(JSON.stringify({ id, method, params }));
});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

// ------------------------------------------------------------------ real input

const KEYS = {
  Enter: { code: 'Enter', vk: 13, text: '\r' }, Tab: { code: 'Tab', vk: 9 }, Escape: { code: 'Escape', vk: 27 },
  ArrowUp: { code: 'ArrowUp', vk: 38 }, ArrowDown: { code: 'ArrowDown', vk: 40 }, ArrowLeft: { code: 'ArrowLeft', vk: 37 }, ArrowRight: { code: 'ArrowRight', vk: 39 },
};
async function press(key) {
  const k = KEYS[key] ?? { code: /\d/.test(key) ? `Digit${key}` : `Key${key.toUpperCase()}`, vk: key.toUpperCase().charCodeAt(0), text: key };
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: k.code, windowsVirtualKeyCode: k.vk, text: k.text });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: k.code, windowsVirtualKeyCode: k.vk });
  await sleep(30);
}
async function click(x, y, button = 'left') {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'left' ? 1 : 2, clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1 });
  await sleep(40);
}
const center = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

async function probe() {
  const res = await send('Runtime.evaluate', { expression: 'JSON.stringify(window.__lodestone ? window.__lodestone.probe() : null)', returnByValue: true });
  const p = JSON.parse(res.result.result.value ?? 'null');
  if (p?.nan) throw new Error('NaN in unit state');
  if (errors.length) throw new Error(`console error: ${errors.join(' | ')}`);
  return p;
}
/** Wait for animations to finish; a turn that never hands control back is a failure. */
async function settle() {
  for (let i = 0; i < 300; i += 1) {
    const p = await probe();
    if (p.result || (p.screen === 'battle' && !p.busy)) return p;
    await sleep(100);
  }
  throw new Error('stuck: the battle never came back to the crew');
}

// ------------------------------------------------------------------ the two players

async function expectScreen(name) {
  for (let i = 0; i < 20; i += 1) {
    const p = await probe();
    if (p.screen === name) {
      // Let one frame draw the screen so its buttons are registered.
      await sleep(150);
      return probe();
    }
    await sleep(50);
  }
  throw new Error(`expected the ${name} screen`);
}

const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
function bestStep(p) {
  let best = null;
  for (const t of p.reach) {
    const d = Math.min(...p.foes.map((f) => manhattan(t, f)));
    if (!best || d < best.d) best = { ...t, d };
  }
  return best;
}
function foeFirst(p) {
  return p.targets.find((t) => p.foes.some((f) => f.id === t.unitId)) ?? p.targets[0];
}

const keyboard = {
  async start(index) {
    // Title menu: NEW CAMPAIGN, SKIRMISH, HOW TO PLAY, CODEX, DIFFICULTY.
    if (index === 0) {
      // Visit How to Play and the Codex first, then a real campaign: crew select, route, FIGHT.
      await press('ArrowDown');
      await press('ArrowDown');
      await press('Enter');
      await expectScreen('howto');
      await press('Escape');
      await press('ArrowDown');
      await press('Enter');
      await expectScreen('codex');
      await press('ArrowRight');
      await press('ArrowDown');
      await press('Escape');
      await press('ArrowUp');
      await press('ArrowUp');
      await press('ArrowUp');
      await press('Enter');
      await expectScreen('crew');
      await press('Enter');
      await expectScreen('route');
      await press('Enter');
      return;
    }
    await press('ArrowDown');
    await press('Enter');
    await expectScreen('route');
    for (let i = 0; i < index; i += 1) await press('ArrowRight');
    await press('Enter');
  },
  async select(p, unit) {
    for (let i = 0; i < 8; i += 1) {
      if (p.ui.selected === unit.id) return p;
      await press('Tab');
      p = await probe();
    }
    return p;
  },
  async tryAbility(p, i) {
    await press(String(i + 1));
    p = await probe();
    if (!p.ui.ability || !p.targets.length) {
      if (p.ui.ability) await press('Escape');
      return false;
    }
    const want = foeFirst(p);
    for (let n = 0; n <= p.targets.length && !(p.ui.target && p.ui.target.x === want.x && p.ui.target.y === want.y); n += 1) {
      await press('Tab');
      p = await probe();
    }
    if (!p.forecast && !p.ui.target) throw new Error('keyboard: Tab gave no target to forecast');
    await press('Enter');
    return true;
  },
  async move(p, tile) {
    const sel = p.crew.find((c) => c.id === p.ui.selected);
    let at = p.ui.cursor ?? { x: sel.x, y: sel.y };
    while (at.x !== tile.x || at.y !== tile.y) {
      const k = at.x < tile.x ? 'ArrowRight' : at.x > tile.x ? 'ArrowLeft' : at.y < tile.y ? 'ArrowDown' : 'ArrowUp';
      await press(k);
      at = (await probe()).ui.cursor;
    }
    await press('Enter');
  },
  async endTurn() {
    await press('e');
    const p = await probe();
    if (!p.ui.confirmEnd) throw new Error('keyboard: E did not ask to confirm the end of the turn');
    await press('Enter');
  },
  async leaveResult(p) {
    await press('Enter');
  },
};

const mouse = {
  async start(index) {
    const go = async (type, pred = () => true) => {
      const p = await probe();
      const r = p.regions.find((g) => g.action.type === type && pred(g.action));
      if (!r) throw new Error(`no ${type} button on ${p.screen}`);
      const c = center(r);
      await click(c.x, c.y);
    };
    if (index === 0) {
      // A real campaign by mouse: swap the Mender for the Stoker on crew select, then FIGHT.
      await go('menu', (a) => a.index === 0);
      await expectScreen('crew');
      await go('pick', (a) => a.index === 6);
      await go('pick', (a) => a.index === 9);
      await go('begin');
      await expectScreen('route');
    } else {
      await go('menu', (a) => a.index === 1);
      await expectScreen('route');
      await go('node', (a) => a.index === index);
    }
    await go('fight');
  },
  async select(p, unit) {
    if (p.ui.selected === unit.id) return p;
    const c = center(unit.box);
    await click(c.x, c.y);
    return probe();
  },
  async tryAbility(p, i) {
    const id = p.abilities[i].id;
    const r = p.regions.find((g) => g.action.type === 'ability' && g.action.id === id);
    if (!r) return false;
    let c = center(r);
    await click(c.x, c.y);
    p = await probe();
    if (!p.ui.ability || !p.targets.length) {
      if (p.ui.ability) await click(c.x, c.y);
      return false;
    }
    const t = foeFirst(p);
    c = t.box ? center(t.box) : { x: t.sx, y: t.sy };
    await click(c.x, c.y);
    p = await probe();
    if (!p.ui.target) throw new Error(`mouse: first click on a target did not forecast it (${p.ui.ability} at ${t.x},${t.y}, unit ${t.unitId})`);
    if (p.busy) throw new Error('mouse: first click on a target committed without confirmation');
    await click(c.x, c.y);
    return true;
  },
  async move(p, tile) {
    await click(tile.sx, tile.sy);
  },
  async endTurn() {
    let p = await probe();
    const c = center(p.regions.find((g) => g.action.type === 'end'));
    await click(c.x, c.y);
    p = await probe();
    if (!p.ui.confirmEnd) throw new Error('mouse: END TURN did not ask to confirm');
    await click(c.x, c.y);
  },
  async leaveResult(p) {
    const r = p.regions[p.regions.length - 1];
    const c = center(r);
    await click(c.x, c.y);
  },
};

async function playBattle(player, index, label) {
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/index.html?seed=${11 + index}` });
  await sleep(600);
  errors.length = 0;
  await player.start(index);
  let p = await settle();
  if (p.screen !== 'battle') throw new Error(`${label}: the battle did not start`);
  let actions = 0;
  let moves = 0;
  let rounds = 0;
  while (!p.result) {
    if (p.round > 30) throw new Error(`${label}: still going at round ${p.round}`);
    const skip = new Set();
    for (let guard = 0; guard < 12; guard += 1) {
      p = await probe();
      if (p.result || p.outcome) break;
      const unit = p.crew.find((c) => !c.acted && !skip.has(c.id));
      if (!unit) break;
      p = await player.select(p, unit);
      if (p.ui.selected !== unit.id) throw new Error(`${label}: could not select ${unit.id}`);
      let acted = false;
      for (let i = 0; i < p.abilities.length && !acted; i += 1) {
        if (p.abilities[i].disabled) continue;
        acted = await player.tryAbility(p, i);
        p = await settle();
      }
      if (!acted && !unit.moved && p.reach.length) {
        const step = bestStep(p);
        if (step) {
          await player.move(p, step);
          p = await settle();
          moves += 1;
          for (let i = 0; i < p.abilities.length && !acted; i += 1) {
            if (p.abilities[i].disabled) continue;
            acted = await player.tryAbility(p, i);
            p = await settle();
          }
        }
      }
      if (acted) actions += 1;
      else skip.add(unit.id);
    }
    if (p.result || p.outcome) {
      p = await settle();
      break;
    }
    await player.endTurn();
    p = await settle();
    rounds += 1;
  }
  for (let i = 0; i < 40 && !p.result; i += 1) {
    await sleep(100);
    p = await probe();
  }
  if (!p.result) throw new Error(`${label}: no result screen`);
  const outcome = (await send('Runtime.evaluate', { expression: 'window.__lodestone.probe().outcome', returnByValue: true })).result.result.value;
  await player.leaveResult(p);
  await sleep(200);
  await probe();
  console.log(`${label}: ${outcome} after ${rounds} turns, ${actions} abilities confirmed, ${moves} moves, no console errors`);
}

const players = mode === 'both' ? ['keyboard', 'mouse'] : [mode];
// One battle of every objective, the forge boss and the final boss.
const battles = which === 'all' ? [0, 7, 8, 13, 17, 23] : [Number(which)];
try {
  for (const name of players) for (const b of battles) await playBattle(name === 'keyboard' ? keyboard : mouse, b, `${name.padEnd(8)} battle ${b + 1}`);
  console.log('PLAYTEST OK');
} catch (err) {
  console.error(`PLAYTEST FAILED: ${err.message}`);
  process.exitCode = 1;
} finally {
  ws.close();
  chrome.kill();
  server.close();
}
