// Screenshot capture: serves game/, drives headless Chrome over the DevTools protocol, renders each shots.json scene to a JPEG.
// Usage: node tools/capture.mjs [--out screenshots] [--only 1-cover.jpg] [--query "?shot=x&seed=1" --name x.jpg]
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(root, 'game');
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i === -1 ? dflt : args[i + 1];
};
const outDir = resolve(root, opt('--out', 'screenshots'));
const only = opt('--only', null);
const single = opt('--query', null);
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const MAX_BYTES = 262144;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = resolve(join(gameDir, p));
  if (!file.startsWith(gameDir) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(8765, '127.0.0.1', r));

const profile = join(process.env.TEMP ?? root, `lodestone-chrome-${process.pid}`);
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=9333', `--user-data-dir=${profile}`, '--window-size=1280,800',
  '--hide-scrollbars', '--force-device-scale-factor=1', '--mute-audio', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });

async function getJson(url) {
  for (let i = 0; i < 80; i += 1) {
    try {
      const r = await fetch(url);
      return await r.json();
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  throw new Error(`no answer from ${url}`);
}

const targets = await getJson('http://127.0.0.1:9333/json/list');
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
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
const send = (method, params = {}) =>
  new Promise((r) => {
    const id = nextId++;
    pending.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

async function capture(query, file) {
  errors.length = 0;
  await send('Page.navigate', { url: `http://127.0.0.1:8765/index.html${query}` });
  let ready = false;
  for (let i = 0; i < 400 && !ready; i += 1) {
    await new Promise((r) => setTimeout(r, 100));
    const res = await send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
    ready = res.result?.result?.value === true;
    if (errors.length) break;
  }
  if (!ready) throw new Error(`${query}: never ready ${errors.join(' | ')}`);
  let quality = 88;
  let bytes;
  for (;;) {
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 1280, height: 800, scale: 1 } });
    bytes = Buffer.from(shot.result.data, 'base64');
    if (bytes.length <= MAX_BYTES - 4096 || quality <= 50) break;
    quality -= 4;
  }
  writeFileSync(file, bytes);
  console.log(`${file}  ${bytes.length} bytes  q${quality}${errors.length ? '  ERRORS: ' + errors.join(' | ') : ''}`);
  if (errors.length) process.exitCode = 1;
}

mkdirSync(outDir, { recursive: true });
try {
  if (single) await capture(single, join(outDir, opt('--name', 'preview.jpg')));
  else {
    const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
    for (const s of shots) if (!only || s.name === only) await capture(s.query, join(outDir, s.name));
  }
} finally {
  ws.close();
  chrome.kill();
  server.close();
}
