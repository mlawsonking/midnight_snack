// Keyboard-only playthrough in Playwright Chromium with screenshots into shots/. The whole loop runs twice,
// at 1920x1080 and at 1280x720 (Milestone 4), and on every screen checks that each HUD rectangle the renderer
// reports (text, controls, the built house) lies inside the 5% TV-safe margin.
// title -> 3 players -> house 1 (teaching): intro, tour bubble, ghost bubble, win with the dot alone ->
// house 2 win -> house 3: fail (explained), take back, retry, win -> house 4: win -> picker with 8 houses ->
// house 5: wedge tour bubble, wedge ghost bubble, win with the wedge in par pieces (par star) -> house 6 win ->
// house 7: lift tour bubble, basket ghost bubble, win with the basket in par -> house 8 win -> the ending (skipped) ->
// picker with every star -> help replay -> settings (volume, reset needs a hold) -> attract mode (any input leaves).
// Milestone 5 adds: the picker card-size gate on every page, par pips while building, the ending with the cat
// visible (the skip button never covers it), picker -> title card -> attract -> back, held-direction repeat,
// a held button acting once, and focus loss releasing a held button.
// Then (1920 only) a stuck run with its explanation, hint after one fail, save migrations (array, v2, v3), a gamepad check.
// Prints a JSON report; exits 1 on any failure.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  const req = createRequire(import.meta.url);
  try { ({ chromium } = req('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }
}

const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p === '/') p = '/index.html';
    const f = join(root, normalize(p).replace(/^(\.\.[/\\])+/, ''));
    const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(b);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const out = { errors: [], steps: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
const ok = (name, cond, extra) => { name += VP.tag ? ' @' + VP.width + 'x' + VP.height : ''; out.steps.push({ name, ok: !!cond, ...(extra || {}) }); if (!cond) out.failed = true; };

let VP = { width: 1920, height: 1080, tag: '' };
async function newPage(init) {
  const ctx = await browser.newContext({ viewport: { width: VP.width, height: VP.height }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') out.errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => out.errors.push('page: ' + e.message));
  if (init) await page.addInitScript(init);
  await page.goto(url); await page.waitForFunction(() => window.__game);
  return page;
}
const G = (p, f, arg) => p.evaluate(f, arg);
async function waitScreen(p, s, ms = 60000) { await p.waitForFunction((s) => window.__game.screen === s, s, { timeout: ms }); }
async function key(p, k) { await p.keyboard.press(k); await sleep(40); }
async function trayTo(p, kind) {
  const list = await G(p, () => window.__game.ui.trayList);
  const idx = list.indexOf(kind);
  for (let i = 0; i < 20 && (await G(p, () => window.__game.ui.tray)) !== idx; i++) await key(p, 'ArrowRight');
}
async function place(p, type, x, y) {
  await trayTo(p, type); await key(p, 'Enter');
  for (let i = 0; i < 40; i++) {
    const c = await G(p, () => { const u = window.__game.ui; const c = u.cells[u.cellIdx]; return c ? c.x + ',' + c.y : null; });
    if (c === x + ',' + y) break; await key(p, 'ArrowRight');
  }
  const before = await G(p, () => window.__game.state.parts.length);
  await key(p, 'Enter');
  ok(`placed ${type} ${x},${y}`, (await G(p, () => window.__game.state.parts.length)) === before + 1);
}
async function holdGo(p) {
  await trayTo(p, 'go');
  await p.keyboard.down('Enter'); await sleep(300); await p.keyboard.up('Enter'); await sleep(100);
  const tapped = await G(p, () => window.__game.screen);
  await p.keyboard.down('Enter'); await sleep(1250); await p.keyboard.up('Enter');
  return tapped;
}
const shot = (p, name) => ((VP.tag ? !name.endsWith('-720.png') : name.endsWith('-720.png')) ? null : p.screenshot({ path: join(root, 'shots', name) })); // the full set at 1920; picker-720 at 1280
// TV-safe margin: every HUD rectangle drawn last frame lies inside SAFE (logical 960x540 units)
const safeSeen = {};
async function safe(p, label) {
  await sleep(120);
  const r = await G(p, () => { const g = window.__game, s = g.safe; const hud = g.hud; return { screen: g.screen, n: hud.length, canvas: g.canvas, bad: hud.filter((q) => q.x < s.x0 - 0.5 || q.y < s.y0 - 0.5 || q.x + q.w > s.x1 + 0.5 || q.y + q.h > s.y1 + 0.5) }; });
  safeSeen[r.screen] = true;
  ok('inside the TV-safe margin: ' + label + ' (' + r.screen + ')', r.n > 0 && r.bad.length === 0 && r.canvas.w === VP.width, { n: r.n, canvas: r.canvas, bad: r.bad.slice(0, 4) });
}


const enterHouse = async (pg, expectIntro = true) => {
  await key(pg, 'Enter');
  if (expectIntro) { await waitScreen(pg, 'intro', 5000); await sleep(150); await key(pg, 'Enter'); }
  await waitScreen(pg, 'build', 5000);
};
const goTo = async (p, sel) => { for (let i = 0; i < 14 && (await G(p, () => window.__game.pickerSel)) !== sel; i++) await key(p, 'ArrowRight'); };

async function mainLoop() {
const p = await newPage();
const fast = VP.tag ? 2 : 1; // the 1280x720 pass runs the presentation a little faster
await sleep(800); await shot(p, 'title.png');
ok('starts on title', (await G(p, () => window.__game.screen)) === 'title');
await safe(p, 'title');
await key(p, 'Enter'); await waitScreen(p, 'players');
await key(p, 'ArrowRight'); // 2 -> 3 players
await safe(p, 'players');
await key(p, 'Enter'); await waitScreen(p, 'picker');
ok('three players chosen', (await G(p, () => window.__game.players)) === 3);
ok('picker shows eight houses, starts on house 1', (await G(p, () => window.__game.houses.length)) === 8 && (await G(p, () => window.__game.pickerSel)) === 1);
const pk = await G(p, () => window.__game.hud.map((q) => q.k));
ok('picker draws the progress strip, the players, settings and title cards and a page of 3 house cards', pk.includes('progress') && ['card:players', 'card:settings', 'card:title'].every((k) => pk.includes(k)) && pk.filter((k) => k === 'card:house').length === 3, { kinds: pk.join() });
await safe(p, 'picker');
// Milestone 5 picker card-size gate: on every page, house cards >= 212x226 logical (Milestone 3), strip cards >= 120x80,
// card star slots >= 34x34 (Milestone 3), everything inside the safe rect. Right goes round every card once.
{
  const seen = [], sizes = [];
  for (let i = 0; i < 11; i++) {
    await sleep(320);
    const r = await G(p, () => ({ sel: window.__game.pickerSel, page: window.__game.pickerPage, hud: window.__game.hud }));
    seen.push(r.sel);
    for (const q of r.hud) if (q.k.startsWith('card') ) sizes.push({ k: q.k, w: +q.w.toFixed(1), h: +q.h.toFixed(1), page: r.page });
    if (i === 0 || i === 3 || i === 6) await safe(p, 'picker page ' + (r.page + 1));
    await key(p, 'ArrowRight');
  }
  const minOf = (k) => sizes.filter((q) => q.k === k).reduce((m, q) => ({ w: Math.min(m.w, q.w), h: Math.min(m.h, q.h) }), { w: 1e9, h: 1e9 });
  const hs = minOf('card:house'), st = minOf('cardstar'), strip = ['card:players', 'card:settings', 'card:title'].map(minOf);
  ok('picker card-size gate: every house card >= 212x226 logical on every page', hs.w >= 212 && hs.h >= 226, { min: hs, pages: [...new Set(sizes.map((q) => q.page))] });
  ok('picker card-size gate: house star slots >= 34x34 logical (Milestone 3 size)', st.w >= 34 && st.h >= 34, { min: st });
  ok('picker card-size gate: players, settings and title cards >= 120x80 logical', strip.every((m) => m.w >= 120 && m.h >= 80), { min: strip });
  ok('picker: right visits players, houses 1..8, settings, title and wraps', seen.join() === '1,2,3,4,5,6,7,8,9,10,0', { seen: seen.join() });
  await goTo(p, 1);
}

// house 1 (teaching house): the goal intro, the tour, then the red dot alone wins
await key(p, 'Enter'); await waitScreen(p, 'intro', 5000);
ok('intro shows on first entering a house', (await G(p, () => window.__game.tour.join())) === 'cat,dog,meter');
await safe(p, 'intro');
await sleep(4700); await shot(p, 'intro.png');
await waitScreen(p, 'tour', 5000); await sleep(1500);
ok('tour plays the cat habit bubble first', (await G(p, () => window.__game.tourStop)) === 'cat');
await safe(p, 'tour');
await shot(p, 'bubble.png');
await key(p, 'Enter'); await waitScreen(p, 'build', 3000);
ok('button skips the tour into building', (await G(p, () => window.__game.screen)) === 'build');
await G(p, (f) => { window.__game.speed = f; }, fast);
await safe(p, 'build tray');
await trayTo(p, 'dot'); await key(p, 'Enter');
for (let i = 0; i < 20 && (await G(p, () => { const u = window.__game.ui; const c = u.cells[u.cellIdx]; return c ? c.x : -1; })) !== 0; i++) await key(p, 'ArrowRight');
await sleep(1300);
ok('dot ghost seen by the cat shows the cat bubble', (await G(p, () => window.__game.bubble)) === 'cat');
await shot(p, 'house1-teach.png');
await key(p, 'ArrowLeft'); await safe(p, 'build back spot'); await key(p, 'ArrowRight');
await key(p, 'Enter');
ok('teaching house: one piece placed', (await G(p, () => window.__game.state.parts.length)) === 1);
await holdGo(p);
await waitScreen(p, 'run', 5000); await sleep(600); await safe(p, 'run');
await waitScreen(p, 'win'); await sleep(1500);
await safe(p, 'win');
ok('house 1 won with the red dot alone', (await G(p, () => window.__game.solved[0])) === true);
await key(p, 'Enter'); await waitScreen(p, 'picker'); await sleep(600);
ok('picker moved to house 2', (await G(p, () => window.__game.pickerSel)) === 2);
ok('teaching house won in par (1 piece): second star', (await G(p, () => window.__game.par[0])) === true);

// house 2 (cottage): only new habits are toured; dog route (red dot by the jar + string)
await key(p, 'Enter'); await waitScreen(p, 'intro', 5000);
const t2 = await G(p, () => window.__game.tour);
ok('cottage tour skips the habit already seen (cat), offers the rest', !t2.includes('cat') && t2.includes('door') && t2.includes('baby'), { tour: t2.join() });
await key(p, 'Enter'); await waitScreen(p, 'build', 3000);
ok('house 2 opened', (await G(p, () => window.__game.house)) === 1);
await place(p, 'dot', 0, 1); await place(p, 'string', 5, 1);
ok('turn passed to third player', (await G(p, () => window.__game.state.turn)) === 2);
const tap = await holdGo(p);
ok('short tap on go does not start', tap === 'build');
await waitScreen(p, 'win'); await sleep(1500);
ok('house 2 won', (await G(p, () => window.__game.solved[1])) === true);
await key(p, 'Enter'); await waitScreen(p, 'picker');

// house 3 (tall house): a noisy first try (ball next to the dog), take it back, finish quietly
await enterHouse(p);
await place(p, 'dot', 0, 0); await place(p, 'rampR', 1, 0); await place(p, 'ball', 3, 1);
await holdGo(p);
await waitScreen(p, 'beat'); await sleep(1100);
const ex3 = await G(p, () => window.__game.explain);
ok('house 3 first run wakes the grown-up, explained', (await G(p, () => window.__game.beat)) === 'woke' && ex3 && ex3.result === 'woke', { reason: ex3 && ex3.reason, bubble: ex3 && ex3.bubble });
await safe(p, 'fail beat');
await shot(p, 'fail-beat.png');
await waitScreen(p, 'rewind', 10000); await sleep(150); await safe(p, 'rewind'); await waitScreen(p, 'build', 10000); await sleep(300);
const f = await G(p, () => ({ fails: window.__game.fails[2], lf: window.__game.state.lastFailure && window.__game.state.lastFailure.result, parts: window.__game.state.parts.length }));
ok('machine stays as built, failure marked', f.fails === 1 && f.lf === 'woke' && f.parts === 3, f);
await trayTo(p, 'undo'); await key(p, 'Enter');
ok('take-back removes the ball', (await G(p, () => window.__game.state.parts.map((q) => q.type).join())) === 'dot,rampR');
await sleep(300);
ok('par pips while building: two of three filled', (await G(p, () => window.__game.parPips.join())) === 'filled,filled,empty' && (await G(p, () => window.__game.hud.some((q) => q.k === 'parPips'))));
await safe(p, 'build with par pips');
await shot(p, 'par-pips.png');
await place(p, 'string', 4, 1); await place(p, 'rampR', 5, 1);
await trayTo(p, 'go'); await sleep(400);
ok('par pips while building: a fourth piece is red, beyond par', (await G(p, () => window.__game.parPips.join())) === 'filled,filled,filled,over');
await shot(p, 'house3-build.png');
await holdGo(p);
await waitScreen(p, 'win'); await sleep(1500);
ok('house 3 won on the retry', (await G(p, () => window.__game.solved[2])) === true);
const wp3 = await G(p, () => window.__game.winPar);
ok('the win screen pips match the build pips (4 used, par 3, no blue star)', wp3 && wp3.used === 4 && wp3.n === 3 && wp3.got === false, wp3);
await key(p, 'Enter'); await waitScreen(p, 'picker');

// house 4 (big house): left stairs, the dog carries the cookie through the string-opened door
ok('picker moved to house 4', (await G(p, () => window.__game.pickerSel)) === 4);
await enterHouse(p);
await place(p, 'dot', 0, 0); await place(p, 'rampL', 3, 0); await place(p, 'string', 3, 1);
await holdGo(p);
await waitScreen(p, 'run');
await p.waitForFunction(() => window.__game.state.items[0].y === 1 || window.__game.state.tick > 12, null, { timeout: 30000 });
await sleep(250);
await shot(p, 'house4-run.png');
await waitScreen(p, 'win'); await sleep(1600);
ok('house 4 won', (await G(p, () => window.__game.solved[3])) === true);
await shot(p, 'win.png');
ok('tall house won with 4 pieces (par 3): no second star', (await G(p, () => window.__game.par.join())) === 'true,true,false,true,false,false,false,false');

// house 5 (crooked house): the tour acts out the wedge habit
await key(p, 'Enter'); await waitScreen(p, 'picker'); await sleep(700);
ok('picker moved to house 5', (await G(p, () => window.__game.pickerSel)) === 5);
await shot(p, 'picker.png');
await key(p, 'Enter'); await waitScreen(p, 'intro', 5000);
const t5 = await G(p, () => window.__game.tour);
ok('house 5 tour includes the wedge habit', t5.includes('wedge'), { tour: t5.join() });
await G(p, () => { window.__game.speed = 4; });
await p.waitForFunction(() => window.__game.tourStop === 'wedge', null, { timeout: 30000 });
await G(p, () => { window.__game.speed = 1; }); await sleep(1500);
ok('tour shows the wedge bubble', (await G(p, () => window.__game.tourStop)) === 'wedge');
await shot(p, 'wedge-bubble.png');
await key(p, 'Enter'); await waitScreen(p, 'build', 3000); await G(p, (f) => { window.__game.speed = f; }, fast);
await place(p, 'dot', 2, 1); await place(p, 'rampR', 5, 1);
await trayTo(p, 'wedge'); await key(p, 'Enter');
for (let i = 0; i < 20 && (await G(p, () => { const u = window.__game.ui; const c = u.cells[u.cellIdx]; return c ? c.x : -1; })) !== 6; i++) await key(p, 'ArrowRight');
await sleep(1300);
ok('wedge ghost by the hall door shows the wedge bubble', (await G(p, () => window.__game.bubble)) === 'wedge');
await shot(p, 'house5-build.png');
await key(p, 'Enter');
ok('wedge placed by the hall door', (await G(p, () => window.__game.state.parts.map((q) => q.type + q.x).join())) === 'dot2,rampR5,wedge6');
await holdGo(p);
await waitScreen(p, 'win'); await sleep(2200);
const wp = await G(p, () => window.__game.winPar);
ok('house 5 won with the wedge in par pieces: par star on the win screen', (await G(p, () => window.__game.solved[4])) && wp && wp.got === true && wp.n === 3 && wp.used === 3, wp);
ok('wedge stopped the cookie quietly in the run', (await G(p, () => window.__game.state.events.some((e) => e.type === 'wedgeStop' && e.who === 'cookie'))));
await safe(p, 'win with the par star');
await shot(p, 'par-win.png');
const stored = await G(p, () => localStorage.getItem('midnight-snack-solved'));
ok('solved houses and par stars stored by id (v4)', stored === '{"v":4,"solved":{"littlehouse":true,"cottage":true,"tallhouse":true,"bighouse":true,"crookedhouse":true},"par":{"littlehouse":true,"cottage":true,"bighouse":true,"crookedhouse":true},"volume":4}', { stored });
// house 6 (tower house): the string opens the kitchen door, the dog carries the cookie upstairs
await key(p, 'Enter'); await waitScreen(p, 'picker');
ok('picker moved to house 6', (await G(p, () => window.__game.pickerSel)) === 6);
await enterHouse(p);
await place(p, 'dot', 8, 1); await place(p, 'rampL', 7, 1); await place(p, 'string', 6, 1);
await holdGo(p);
await waitScreen(p, 'run');
await p.waitForFunction(() => { const s = window.__game.state; return s.items[0].state === 'carried' || s.tick > 18; }, null, { timeout: 30000 });
await sleep(900);
await shot(p, 'house6-run.png');
await waitScreen(p, 'win', 60000); await sleep(1500);
ok('house 6 won in par (3 pieces)', (await G(p, () => window.__game.solved[5])) === true && (await G(p, () => window.__game.par[5])) === true);

// house 7 (mill house, Milestone 4): the tour acts out the basket lift; the basket hoists the cookie upstairs
await key(p, 'Enter'); await waitScreen(p, 'picker');
ok('picker moved to house 7', (await G(p, () => window.__game.pickerSel)) === 7);
await key(p, 'Enter'); await waitScreen(p, 'intro', 5000);
const t7 = await G(p, () => window.__game.tour);
ok('house 7 tour includes the new lift habit', t7.includes('lift'), { tour: t7.join() });
await G(p, () => { window.__game.speed = 4; });
await p.waitForFunction(() => window.__game.tourStop === 'lift', null, { timeout: 30000 });
await G(p, () => { window.__game.speed = 1; }); await sleep(1700);
ok('tour shows the lift bubble', (await G(p, () => window.__game.tourStop)) === 'lift');
await shot(p, 'lift-bubble.png');
await key(p, 'Enter'); await waitScreen(p, 'build', 3000); await G(p, (f) => { window.__game.speed = f; }, fast);
ok('house 7 tray has the basket', (await G(p, () => window.__game.ui.trayList)).includes('basket'));
await place(p, 'dot', 6, 1); await place(p, 'rampL', 7, 1);
await trayTo(p, 'basket'); await key(p, 'Enter');
for (let i = 0; i < 20 && (await G(p, () => { const u = window.__game.ui; const c = u.cells[u.cellIdx]; return c ? c.x : -1; })) !== 4; i++) await key(p, 'ArrowRight');
await sleep(1300);
ok('basket ghost shows the lift bubble', (await G(p, () => window.__game.bubble)) === 'lift');
await safe(p, 'build with the basket ghost');
await shot(p, 'house7-build.png');
await key(p, 'Enter');
ok('basket placed', (await G(p, () => window.__game.state.parts.map((q) => q.type + q.x).join())) === 'dot6,rampL7,basket4');
await holdGo(p);
await waitScreen(p, 'run');
await p.waitForFunction(() => window.__game.state.events.some((e) => e.type === 'lift' && e.who === 'cookie'), null, { timeout: 30000 });
await waitScreen(p, 'win', 60000); await sleep(2000);
const wp7 = await G(p, () => window.__game.winPar);
ok('house 7 won with the basket lift in par (3 pieces)', (await G(p, () => window.__game.solved[6])) && wp7 && wp7.got && wp7.n === 3, wp7);

// house 8 (moon house, the finale): string + basket, then the ending plays by itself; the button skips it
await key(p, 'Enter'); await waitScreen(p, 'picker');
ok('picker moved to house 8', (await G(p, () => window.__game.pickerSel)) === 8);
await enterHouse(p);
ok('house 8 opened', (await G(p, () => window.__game.house)) === 7);
await place(p, 'dot', 8, 1); await place(p, 'rampL', 7, 1); await place(p, 'string', 6, 1); await place(p, 'basket', 4, 1);
await holdGo(p);
await waitScreen(p, 'run');
await G(p, () => { window.__game.speed = 1; });
await p.waitForFunction(() => window.__game.state.events.some((e) => e.type === 'stringPull'), null, { timeout: 30000 });
await sleep(700);
await shot(p, 'house8-run.png');
await G(p, (f) => { window.__game.speed = f; }, fast);
await waitScreen(p, 'win', 60000); await sleep(1500);
ok('house 8 won in par (4 pieces)', (await G(p, () => window.__game.solved[7])) && (await G(p, () => window.__game.par[7])));
await waitScreen(p, 'ending', 10000);
ok('the ending starts by itself after the last win', (await G(p, () => window.__game.screen)) === 'ending');
await G(p, () => { window.__game.speed = 1; });
await key(p, 'Enter'); await sleep(100);
ok('a press in the first moment does not skip the ending (guard)', (await G(p, () => window.__game.screen)) === 'ending');
{
  const samples = [];
  let shotTaken = false;
  for (let i = 0; i < 40; i++) {
    const r = await G(p, () => ({ since: window.__game.endingSince, cat: window.__game.actors.find((a) => a.k === 'cat'), btn: window.__game.hud.find((q) => q.k === 'go'), screen: window.__game.screen }));
    if (r.screen !== 'ending' || r.since > 12300) break;
    const hit = r.cat && r.btn && !(r.cat.x + r.cat.w <= r.btn.x || r.btn.x + r.btn.w <= r.cat.x || r.cat.y + r.cat.h <= r.btn.y || r.btn.y + r.btn.h <= r.cat.y);
    const inView = r.cat && r.cat.x >= 0 && r.cat.y >= 0 && r.cat.x + r.cat.w <= 960 && r.cat.y + r.cat.h <= 540;
    samples.push({ t: Math.round(r.since), btn: !!r.btn, hit: !!hit, inView: !!inView, cat: r.cat && [r.cat.x, r.cat.y, r.cat.w, r.cat.h].map(Math.round) });
    if (!shotTaken && r.since > 8500) { await safe(p, 'ending'); await shot(p, 'ending.png'); await shot(p, 'ending-cat.png'); shotTaken = true; }
    await sleep(280);
  }
  const shown = samples.filter((q) => q.btn), early = samples.filter((q) => q.btn && q.t < 1150);
  ok('ending: the skip button never covers the cat while it shows', samples.length > 20 && shown.length > 10 && !samples.some((q) => q.hit), { n: samples.length, shown: shown.length, hits: samples.filter((q) => q.hit).slice(0, 3) });
  ok('ending: the skip button fades in only after the guard', early.length === 0 && samples.some((q) => !q.btn), { early: early.slice(0, 2) });
  ok('ending: the cat is in view once the camera pulls back', samples.filter((q) => q.t > 5500).every((q) => q.inView), { late: samples.filter((q) => q.t > 5500 && !q.inView).slice(0, 3) });
}
await key(p, 'Enter'); await waitScreen(p, 'picker', 3000);
ok('the button skips the ending to the picker', (await G(p, () => window.__game.screen)) === 'picker');
await G(p, (f) => { window.__game.speed = f; }, fast);
await sleep(600);
const prog = await G(p, () => ({ s: window.__game.solved.filter(Boolean).length, b: window.__game.par.filter(Boolean).length }));
ok('picker progress: 8 of 8 gold stars, 7 of 8 blue', prog.s === 8 && prog.b === 7, prog);
await safe(p, 'picker with every gold star');
await shot(p, 'picker8.png'); await shot(p, 'picker-720.png');

// the help slot replays the intro and the whole tour (house 1, all solved)
await enterHouse(p, false);
await trayTo(p, 'help'); await key(p, 'Enter');
ok('help slot replays the intro with every habit', (await G(p, () => window.__game.screen)) === 'intro' && (await G(p, () => window.__game.tour.length)) === 3);
await key(p, 'Enter'); await waitScreen(p, 'build', 3000);
await trayTo(p, 'home'); await p.keyboard.down('Enter'); await sleep(1250); await p.keyboard.up('Enter'); await waitScreen(p, 'picker', 3000);

// settings card: louder / quieter (bars), reset progress needs a 1-second hold, back
await goTo(p, 9);
ok('settings card is after the eight houses', (await G(p, () => window.__game.pickerSel)) === 9);
await key(p, 'Enter'); await waitScreen(p, 'settings', 3000);
ok('settings opens on quieter', (await G(p, () => window.__game.settingsSel)) === 'quieter');
await key(p, 'ArrowRight'); await key(p, 'Enter'); await sleep(200);
ok('louder: volume 5, audio follows, saved', (await G(p, () => window.__game.volume)) === 5 && (await G(p, () => window.__game.audioVolume)) === 5 && JSON.parse(await G(p, () => localStorage.getItem('midnight-snack-solved'))).volume === 5);
await key(p, 'Enter'); ok('volume stops at 5', (await G(p, () => window.__game.volume)) === 5);
await key(p, 'ArrowLeft'); await key(p, 'Enter'); await key(p, 'Enter'); await sleep(200);
ok('quieter twice: volume 3', (await G(p, () => window.__game.volume)) === 3 && (await G(p, () => window.__game.audioVolume)) === 3);
await key(p, 'ArrowRight'); await key(p, 'ArrowRight');
ok('reset slot selected', (await G(p, () => window.__game.settingsSel)) === 'reset');
await safe(p, 'settings');
await p.keyboard.down('Enter'); await sleep(400);
const hold = await G(p, () => window.__game.resetHold);
await shot(p, 'settings.png');
await p.keyboard.up('Enter'); await sleep(200);
ok('a short press on reset fills the ring but resets nothing', hold > 0.2 && hold < 0.9 && (await G(p, () => window.__game.solved.filter(Boolean).length)) === 8, { hold });
await p.keyboard.down('Enter'); await sleep(1300); await p.keyboard.up('Enter'); await sleep(200);
const rs = await G(p, () => ({ s: window.__game.solved.filter(Boolean).length, b: window.__game.par.filter(Boolean).length, store: JSON.parse(localStorage.getItem('midnight-snack-solved')), seen: JSON.parse(localStorage.getItem('midnight-snack-seen')) }));
ok('holding reset clears stars, par stars and seen intros; keeps the volume', rs.s === 0 && rs.b === 0 && Object.keys(rs.store.solved).length === 0 && Object.keys(rs.store.par).length === 0 && rs.store.volume === 3 && Object.keys(rs.seen.intro).length === 0, rs);
await key(p, 'ArrowRight'); await key(p, 'Enter'); await waitScreen(p, 'picker', 3000);
ok('back returns to the picker on the settings card', (await G(p, () => window.__game.pickerSel)) === 9);
await sleep(400);
const prog0 = await G(p, () => window.__game.hud.filter((q) => q.k === 'progress').length);
ok('picker after reset: progress strip still drawn, no stars', prog0 === 1 && (await G(p, () => window.__game.solved.join())) === 'false,false,false,false,false,false,false,false');
await key(p, 'ArrowRight'); await sleep(300);
ok('the title card is after settings', (await G(p, () => window.__game.pickerSel)) === 10 && (await G(p, () => window.__game.hud.some((q) => q.k === 'card:title'))));
await shot(p, 'picker-title-return.png');
await key(p, 'Enter'); await waitScreen(p, 'title', 3000);
ok('picker -> title: the title card returns to the title', (await G(p, () => window.__game.screen)) === 'title');
await G(p, () => { window.__game.speed = 5; }); // 25 s alone -> 5 s
await waitScreen(p, 'attract', 15000);
ok('title -> attract: the demo starts again by itself after a game', (await G(p, () => window.__game.screen)) === 'attract');
await safe(p, 'attract after a game');
await key(p, 'ArrowRight'); await sleep(150);
ok('attract -> back to the title on any input', (await G(p, () => window.__game.screen)) === 'title');
await G(p, (f) => { window.__game.speed = f; }, fast);
await key(p, 'Enter'); await waitScreen(p, 'players', 3000); await key(p, 'Enter'); await waitScreen(p, 'picker', 3000);
await goTo(p, 0); await key(p, 'ArrowLeft'); await sleep(100);
ok('left from the players card wraps to the title card', (await G(p, () => window.__game.pickerSel)) === 10);
await key(p, 'ArrowRight'); await key(p, 'Enter'); await waitScreen(p, 'players', 3000);
ok('players card (wraps round from the title card)', (await G(p, () => window.__game.screen)) === 'players');
await p.context().close();

// attract mode: the title left alone plays a demo; any input (left, right or the button) returns to the title
const a = await newPage();
await G(a, () => { window.__game.speed = 5; }); // 25 s of idle -> 5 s
await waitScreen(a, 'attract', 15000);
ok('attract mode starts when the title is left alone', (await G(a, () => window.__game.screen)) === 'attract');
await a.waitForFunction(() => window.__game.attract && window.__game.attract.phase !== 'build', null, { timeout: 15000 });
const at = await G(a, () => ({ a: window.__game.attract, parts: window.__game.state.parts.length }));
ok('the demo builds a known solution, then runs it', at.parts >= 1 && at.parts === at.a.pieces, at);
await safe(a, 'attract');
await shot(a, 'attract.png');
await key(a, 'ArrowLeft'); await sleep(150);
ok('left leaves the attract mode to the title', (await G(a, () => window.__game.screen)) === 'title');
await waitScreen(a, 'attract', 15000);
await key(a, 'Enter'); await sleep(300);
ok('the button leaves the attract mode to the title (and starts nothing)', (await G(a, () => window.__game.screen)) === 'title');
await key(a, 'Enter'); await sleep(150);
ok('the next press starts the game as usual', (await G(a, () => window.__game.screen)) === 'players');
await a.context().close();

// a Milestone 3 save (v3) migrates to v4 without losing a star
const v3 = await newPage(() => { try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('midnight-snack-solved', '{"v":3,"solved":{"littlehouse":true,"crookedhouse":true,"towerhouse":true},"par":{"littlehouse":true,"towerhouse":true}}'); } } catch (e) {} });
await v3.reload(); await v3.waitForFunction(() => window.__game);
ok('v3 save loads: stars and par stars kept', (await G(v3, () => window.__game.solved.join())) === 'true,false,false,false,true,true,false,false' && (await G(v3, () => window.__game.par.join())) === 'true,false,false,false,false,true,false,false');
await key(v3, 'Enter'); await key(v3, 'Enter'); await waitScreen(v3, 'picker');
await goTo(v3, 9); await key(v3, 'Enter'); await waitScreen(v3, 'settings'); await key(v3, 'Enter'); await sleep(200);
ok('the next save writes v4 with the same stars', (await G(v3, () => localStorage.getItem('midnight-snack-solved'))) === '{"v":4,"solved":{"littlehouse":true,"crookedhouse":true,"towerhouse":true},"par":{"littlehouse":true,"towerhouse":true},"volume":3}');
await v3.reload(); await v3.waitForFunction(() => window.__game);
ok('v4 save reloads with the volume', (await G(v3, () => window.__game.volume)) === 3 && (await G(v3, () => window.__game.par[5])) === true);
await v3.context().close();
for (const s of ['title', 'players', 'picker', 'intro', 'tour', 'build', 'run', 'beat', 'rewind', 'win', 'ending', 'settings', 'attract']) ok('safe margin checked on screen ' + s, safeSeen[s]);
}

await mainLoop();
VP = { width: 1280, height: 720, tag: '-720' };
for (const k of Object.keys(safeSeen)) delete safeSeen[k];
await mainLoop();
VP = { width: 1920, height: 1080, tag: '' };

// a stuck run in the cottage (a lone ramp) explains itself: the cat never woke, so the jar never tipped
const sp = await newPage();
await key(sp, 'Enter'); await key(sp, 'Enter'); await waitScreen(sp, 'picker'); await key(sp, 'ArrowRight');
await enterHouse(sp);
await place(sp, 'rampR', 2, 1);
await holdGo(sp);
await waitScreen(sp, 'beat', 30000); await sleep(1700);
const exs = await G(sp, () => window.__game.explain);
ok('stuck run shows the explanation (cat bubble)', exs && exs.result === 'stuck' && exs.reason === 'catAsleep' && exs.bubble === 'cat', exs);
await shot(sp, 'explain-stuck.png');
await waitScreen(sp, 'build', 15000); await sleep(300);
const h1 = await G(sp, () => window.__game.hint);
ok('hint glows after one failed run', h1 && h1.type === 'dot' && h1.x === 0, { hint: h1 });
await sp.context().close();

// hint: one woke run in the cottage (red dot alone), then a soft glow shows where the string goes
const hp = await newPage();
await key(hp, 'Enter'); await key(hp, 'Enter'); await waitScreen(hp, 'picker'); await key(hp, 'ArrowRight');
await enterHouse(hp);
await G(hp, () => { window.__game.speed = 3; });
await place(hp, 'dot', 0, 1);
await holdGo(hp); await waitScreen(hp, 'beat');
const exw = await G(hp, () => window.__game.explain);
ok('woke run explained: the creak woke the baby', exw && exw.reason === 'noiseWokeBaby' && exw.bubble === 'door', exw);
await waitScreen(hp, 'build', 15000); await sleep(300);
const hint = await G(hp, () => window.__game.hint);
ok('hint glows after one failed run (woke)', hint && hint.type === 'string' && hint.x === 5, { hint });
await trayTo(hp, 'string'); await sleep(500); await shot(hp, 'hint.png');
await hp.context().close();

// an old Milestone 2 save (3-entry array: cottage, tall, big) is migrated to house ids
const mp = await newPage(() => { try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('midnight-snack-solved', '[true,false,true]'); } } catch (e) {} });
await mp.reload(); await mp.waitForFunction(() => window.__game);
ok('old 3-entry save migrated', (await G(mp, () => window.__game.solved.join())) === 'false,true,false,true,false,false,false,false');
await mp.context().close();
// a Milestone 2/teaching-pass save (v2, no par) still loads; no second stars yet
const v2 = await newPage(() => { try { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', '1'); localStorage.setItem('midnight-snack-solved', '{"v":2,"solved":{"littlehouse":true,"bighouse":true}}'); } } catch (e) {} });
await v2.reload(); await v2.waitForFunction(() => window.__game);
ok('v2 save migrated (stars kept, no par stars)', (await G(v2, () => window.__game.solved.join())) === 'true,false,false,true,false,false,false,false' && (await G(v2, () => window.__game.par.join())) === 'false,false,false,false,false,false,false,false');
await v2.context().close();

// gamepad: A starts from the title, d-pad moves, held A on go runs
const padInit = () => {
  window.__pad = { a: false, l: false, r: false };
  navigator.getGamepads = () => [{ connected: true, index: 0, id: 'fake', buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 0 ? window.__pad.a : i === 14 ? window.__pad.l : i === 15 ? window.__pad.r : false, value: 0 })), axes: [0, 0, 0, 0] }];
};
const g = await newPage(padInit);
const padTap = async (k) => { await g.evaluate((k) => { window.__pad[k] = true; }, k); await sleep(120); await g.evaluate((k) => { window.__pad[k] = false; }, k); await sleep(120); };
await padTap('a'); await padTap('a'); await padTap('a'); await sleep(200); await padTap('a');
ok('gamepad A reaches a house (A skips the intro)', (await G(g, () => window.__game.screen)) === 'build');
const goIdx = await G(g, () => window.__game.ui.trayList.indexOf('go'));
for (let i = 0; i < goIdx; i++) await padTap('r');
await g.evaluate(() => { window.__pad.a = true; }); await sleep(1400); await g.evaluate(() => { window.__pad.a = false; });
ok('gamepad held A on go runs', ['run', 'beat', 'win', 'rewind'].includes(await G(g, () => window.__game.screen)));
await g.context().close();
// a held direction repeats at a steady pace (keyboard and gamepad alike); a held button never acts twice
const r = await newPage(padInit);
await key(r, 'Enter'); await key(r, 'Enter'); await waitScreen(r, 'picker');
const s0 = await G(r, () => window.__game.pickerSel);
await r.keyboard.down('ArrowRight'); await sleep(1000); await r.keyboard.up('ArrowRight'); await sleep(100);
const s1 = await G(r, () => window.__game.pickerSel);
const movedK = (s1 - s0 + 11) % 11;
ok('keyboard: a held right repeats steadily (1 + about 3 in 1 s)', movedK >= 3 && movedK <= 5, { moved: movedK });
await r.evaluate(() => { window.__pad.r = true; }); await sleep(1000); await r.evaluate(() => { window.__pad.r = false; }); await sleep(100);
const movedP = ((await G(r, () => window.__game.pickerSel)) - s1 + 11) % 11;
ok('gamepad: a held right repeats at the same pace', Math.abs(movedP - movedK) <= 1, { keyboard: movedK, pad: movedP });
await goTo(r, 1); await r.keyboard.down('Enter'); await sleep(2500);
const scr = await G(r, () => window.__game.screen);
await r.keyboard.up('Enter'); await sleep(200);
ok('a held button opens the house once and does not skip its intro', scr === 'intro' && (await G(r, () => window.__game.screen)) === 'intro', { held: scr });
await key(r, 'Enter'); await waitScreen(r, 'build', 3000); // skip the intro
const kd = () => r.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })));
await kd(); await sleep(100); // a part slot: its ghost appears; the key-up is lost (focus moved away)
await r.evaluate(() => window.dispatchEvent(new Event('blur'))); await sleep(100);
const n0 = await G(r, () => window.__game.state.parts.length);
await kd(); await sleep(100);
ok('losing focus releases a held button (the next press places the piece)', (await G(r, () => window.__game.state.parts.length)) === n0 + 1);
await r.context().close();

await browser.close(); server.close();
out.errorCount = out.errors.length;
out.passed = out.steps.filter((s) => s.ok).length + '/' + out.steps.length;
console.log(JSON.stringify(out, null, 1));
if (out.failed || out.errorCount) process.exit(1);
