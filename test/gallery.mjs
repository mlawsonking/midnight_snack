// Milestone 5 consistency gallery: a screenshot of every habit bubble (from the help replay's tour),
// every explain() reason a house can produce (on its failure beat, and the build view after the rewind),
// and each picker page. Writes shots/gallery/*.png (1920x1080) and prints a JSON list; exits 1 on error.
// The setups were found by searching every house up to 3 pieces (jarNotTipped needs a house without a
// cat, and every house has one, so it cannot happen).
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  const req = createRequire(import.meta.url);
  try { ({ chromium } = req('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }
}
const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    const f = join(root, normalize(p).replace(/^(\.\.[/\\])+/, ''));
    const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(b);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const dir = join(root, 'shots', 'gallery'); await mkdir(dir, { recursive: true });
const browser = await chromium.launch();
const out = { errors: [], shots: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IDS = ['littlehouse', 'cottage', 'tallhouse', 'bighouse', 'crookedhouse', 'towerhouse', 'millhouse', 'moonhouse'];
const seenAll = JSON.stringify({ intro: Object.fromEntries(IDS.map((k) => [k, true])), habits: Object.fromEntries(['cat', 'catMouse', 'tip', 'dog', 'door', 'wedge', 'lift', 'baby', 'meter'].map((k) => [k, true])) });
async function newPage() {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') out.errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => out.errors.push('page: ' + e.message));
  await page.addInitScript((s) => { try { localStorage.setItem('midnight-snack-seen', s); } catch (e) {} }, seenAll);
  await page.goto(url); await page.waitForFunction(() => window.__game);
  return page;
}
const G = (p, f, a) => p.evaluate(f, a);
const key = async (p, k) => { await p.keyboard.press(k); await sleep(40); };
const waitScreen = (p, s, ms = 60000) => p.waitForFunction((s) => window.__game.screen === s, s, { timeout: ms });
const shot = async (p, name, note) => { await p.screenshot({ path: join(dir, name) }); out.shots.push({ name, ...(note || {}) }); };
async function openHouse(p, i) {
  await key(p, 'Enter'); await waitScreen(p, 'players'); await key(p, 'Enter'); await waitScreen(p, 'picker');
  for (let k = 0; k < 14 && (await G(p, () => window.__game.pickerSel)) !== i + 1; k++) await key(p, 'ArrowRight');
  await key(p, 'Enter'); await waitScreen(p, 'build', 5000);
}
async function trayTo(p, kind) { const list = await G(p, () => window.__game.ui.trayList); for (let i = 0; i < 20 && (await G(p, () => window.__game.ui.tray)) !== list.indexOf(kind); i++) await key(p, 'ArrowRight'); }
async function place(p, { type, x, y }) {
  await trayTo(p, type); await key(p, 'Enter');
  for (let i = 0; i < 60; i++) { const c = await G(p, () => { const u = window.__game.ui; const c = u.cells[u.cellIdx]; return c ? c.x + ',' + c.y : null; }); if (c === x + ',' + y) break; await key(p, 'ArrowRight'); }
  await key(p, 'Enter');
}
async function go(p) { await trayTo(p, 'go'); await p.keyboard.down('Enter'); await sleep(1150); await p.keyboard.up('Enter'); }

const REASONS = {
  catAsleep: [1, [{ type: 'rampR', x: 2, y: 1 }]],
  catMissedJar: [0, [{ type: 'dot', x: 1, y: 1 }]],
  catMissedJarMouse: [3, [{ type: 'mouse', x: 10, y: 0 }]],
  cookieStopped: [2, [{ type: 'dot', x: 0, y: 0 }]],
  noiseWokeBaby: [1, [{ type: 'dot', x: 0, y: 1 }]],
  closedDoor: [5, [{ type: 'dot', x: 6, y: 1 }]],
  goingRound: [1, [{ type: 'rampR', x: 2, y: 1 }, { type: 'rampL', x: 4, y: 1 }, { type: 'dot', x: 0, y: 1 }]],
  loudDoor: [3, [{ type: 'dot', x: 0, y: 0 }]],
  dogFetchedOther: [2, [{ type: 'ball', x: 1, y: 1 }, { type: 'dot', x: 0, y: 0 }]],
  tooLoud: [3, [{ type: 'mouse', x: 1, y: 0 }]],
  wedgeRattle: [4, [{ type: 'rampR', x: 5, y: 1 }, { type: 'ball', x: 5, y: 1 }, { type: 'wedge', x: 2, y: 1 }]],
  wedgeStopped: [5, [{ type: 'dot', x: 7, y: 1 }, { type: 'wedge', x: 6, y: 1 }]],
  doorWedged: [5, [{ type: 'dot', x: 6, y: 1 }, { type: 'wedge', x: 5, y: 1 }]],
  liftTaken: [7, [{ type: 'rampR', x: 6, y: 1 }, { type: 'mouse', x: 6, y: 1 }, { type: 'basket', x: 8, y: 1 }]],
};
const only = process.argv[2];
for (const [name, [house, pieces]] of Object.entries(REASONS)) {
  if (only && only !== 'reasons' && only !== name) continue;
  const p = await newPage();
  await openHouse(p, house);
  for (const pc of pieces) await place(p, pc);
  const placed = await G(p, () => window.__game.state.parts.length);
  await go(p); await G(p, () => { window.__game.speed = 3; });
  await waitScreen(p, 'beat', 60000); await G(p, () => { window.__game.speed = 1; });
  await sleep(2200);
  const ex = await G(p, () => window.__game.explain);
  await shot(p, 'beat-' + name + '.png', { house, placed, reason: ex && ex.reason, bubble: ex && ex.bubble, result: ex && ex.result });
  await waitScreen(p, 'build', 15000); await sleep(1600);
  await shot(p, 'after-' + name + '.png', { reason: ex && ex.reason });
  await p.context().close();
}
if (!only || only === 'bubbles') for (const [house, list] of [[1, ['cat']], [7, ['catMouse', 'tip', 'dog', 'door', 'wedge', 'lift', 'baby', 'meter']]]) {
  const p = await newPage();
  await openHouse(p, house);
  await trayTo(p, 'help'); await key(p, 'Enter');
  for (const b of list) {
    await G(p, () => { window.__game.speed = 8; });
    await p.waitForFunction((b) => window.__game.tourStop === b, b, { timeout: 60000 });
    await G(p, () => { window.__game.speed = 1; });
    await sleep(1500); await shot(p, 'bubble-' + b + '.png', { house, bubble: b });
    if (b === 'catMouse') { await sleep(2600); await shot(p, 'bubble-catMouse-2.png', { house, bubble: b, cycle: 2 }); }
  }
  await p.context().close();
}
if (!only || only === 'picker') {
  const p = await newPage();
  await key(p, 'Enter'); await waitScreen(p, 'players'); await key(p, 'Enter'); await waitScreen(p, 'picker');
  for (const sel of [1, 4, 7, 10]) { for (let k = 0; k < 14 && (await G(p, () => window.__game.pickerSel)) !== sel; k++) await key(p, 'ArrowRight'); await sleep(500); await shot(p, 'picker-sel' + sel + '.png', { sel, page: await G(p, () => window.__game.pickerPage) }); }
  await p.context().close();
}
await browser.close(); server.close();
console.log(JSON.stringify(out, null, 1));
if (out.errors.length) process.exit(1);
