// Milestone 5 audio levels. Renders every sound offline (OfflineAudioContext in Playwright Chromium,
// 48 kHz stereo) through the game's own chain (fx/ambience -> dry + room reverb -> master volume) and
// reports peak, RMS and a loudness figure per sound. Gates (MILESTONE-5.md item 4):
//  - no sample peak above -1 dBFS at volume 5, for every sound and for the ambience;
//  - event sounds grouped by the engine's noise value (quiet 0, noisy 1, loud 2-3): each within 4 dB of
//    its group's median loudness, and the medians rise by at least 3 dB from quiet to noisy to loud;
//  - menu cues (tick, tap, pop) within 4 dB of each other;
//  - at volumes 1..5 every peak is v/4 of its volume-4 peak (within 2%); volume 0 is silent.
// Loudness: K-weighted (ITU BS.1770 pre-filter, 48 kHz), the loudest 100 ms window, channels summed,
// -0.691 + 10 log10(mean square). Prints a table and JSON; exits 1 on any failure.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
import { LEVEL_LIST } from '../src/engine.js';
const BASE_NOISE = {}; // the noise each event makes (the same in every house), read from the level data
for (const L of LEVEL_LIST) for (const [k, v] of Object.entries(L.noise)) BASE_NOISE[k] = Math.max(BASE_NOISE[k] ?? 0, v);
let chromium;
try { ({ chromium } = await import('playwright')); } catch {
  const req = createRequire(import.meta.url);
  try { ({ chromium } = req('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/node_modules/')('playwright')); }
}
const root = fileURLToPath(new URL('..', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>levels</title>'); return; }
    const f = join(root, normalize(p).replace(/^(\.\.[/\\])+/, ''));
    const b = await readFile(f); res.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); res.end(b);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url + 'blank');

// Renders inside the page; returns per-sound stats for one volume.
const measure = (volume, names, ambience) => page.evaluate(async ({ volume, names, ambience }) => {
  const A = await import('/src/audio.js');
  const SR = 48000;
  const kw = (x) => { // K-weighting: high shelf then RLB high-pass (BS.1770 coefficients at 48 kHz)
    const st = [[[1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]], [[1, -2, 1], [1, -1.99004745483398, 0.99007225036621]]];
    let y = x;
    for (const [b, a] of st) {
      const o = new Float32Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < y.length; i++) { const v = b[0] * y[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; }
      y = o;
    }
    return y;
  };
  const out = {};
  for (const name of names) {
    const dur = ambience ? 10 : 4;
    const oc = new OfflineAudioContext(2, SR * dur, SR);
    A.setMuted(false); A.setVolume(volume);
    A.attachContext(oc, { ambience });
    if (!ambience) A.sfx[name]();
    const buf = await oc.startRendering();
    const ch = [buf.getChannelData(0), buf.getChannelData(1)];
    let peak = 0;
    for (const c of ch) for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (a > peak) peak = a; }
    // active span: first to last sample within 60 dB of the peak
    let s0 = -1, s1 = -1; const th = peak * 0.001;
    for (let i = 0; i < ch[0].length; i++) if (Math.abs(ch[0][i]) > th || Math.abs(ch[1][i]) > th) { if (s0 < 0) s0 = i; s1 = i; }
    let ss = 0; for (const c of ch) for (let i = s0; i <= s1; i++) ss += c[i] * c[i];
    const rms = s0 < 0 ? 0 : Math.sqrt(ss / (2 * (s1 - s0 + 1)));
    const k = ch.map(kw), W = SR / 10, hop = SR / 100;
    const pre = k.map((c) => { const p = new Float64Array(c.length + 1); for (let i = 0; i < c.length; i++) p[i + 1] = p[i] + c[i] * c[i]; return p; });
    let best = 0;
    for (let i = 0; i + W <= ch[0].length; i += hop) { const m = (pre[0][i + W] - pre[0][i] + pre[1][i + W] - pre[1][i]) / W; if (m > best) best = m; }
    out[name] = { peak, rms, loud: best > 0 ? -0.691 + 10 * Math.log10(best) : -Infinity, active: s0 < 0 ? 0 : (s1 - s0) / SR };
  }
  return out;
}, { volume, names, ambience: !!ambience });

const names = await page.evaluate(async () => Object.keys((await import('/src/audio.js')).sfx));
const eventSound = await page.evaluate(async () => (await import('/src/audio.js')).eventSound);
const db = (x) => (x > 0 ? 20 * Math.log10(x) : -Infinity);
const v5 = await measure(5, names), v4 = await measure(4, names);
const amb5 = (await measure(5, ['ambience'], true)).ambience;
const fails = [];
// groups by the noise of the engine events that play each sound
const groupOf = (n) => (n === 0 ? 'quiet' : n === 1 ? 'noisy' : 'loud');
const soundGroup = {};
for (const [ev, snd] of Object.entries(eventSound)) {
  const g = groupOf(BASE_NOISE[ev] ?? 0);
  if (soundGroup[snd] && soundGroup[snd] !== g) fails.push(`sound ${snd} is played by events of two noise groups (${soundGroup[snd]}, ${g})`);
  soundGroup[snd] = g;
}
const UI = ['tick', 'tap', 'pop'];
for (const u of UI) if (soundGroup[u]) fails.push(`menu cue ${u} is also an event sound (${soundGroup[u]})`);
const median = (a) => { const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const groups = { quiet: [], noisy: [], loud: [], menu: UI };
for (const [snd, g] of Object.entries(soundGroup)) groups[g].push(snd);
const med = {};
for (const [g, list] of Object.entries(groups)) {
  med[g] = median(list.map((n) => v4[n].loud));
  for (const n of list) if (Math.abs(v4[n].loud - med[g]) > 4) fails.push(`${n} (${g}) is ${(v4[n].loud - med[g]).toFixed(1)} dB from its group median`);
}
if (med.noisy - med.quiet < 3) fails.push(`noisy median only ${(med.noisy - med.quiet).toFixed(1)} dB above quiet`);
if (med.loud - med.noisy < 3) fails.push(`loud median only ${(med.loud - med.noisy).toFixed(1)} dB above noisy`);
for (const n of names) if (db(v5[n].peak) > -1) fails.push(`${n} peaks at ${db(v5[n].peak).toFixed(2)} dBFS at volume 5`);
if (db(amb5.peak) > -1) fails.push(`ambience peaks at ${db(amb5.peak).toFixed(2)} dBFS`);
const scale = {};
for (const v of [0, 1, 2, 3, 5]) {
  const r = v === 5 ? v5 : await measure(v, names);
  let worst = 0;
  for (const n of names) {
    if (v === 0) { if (r[n].peak > 1e-6) fails.push(`${n} not silent at volume 0 (${r[n].peak})`); continue; }
    const ratio = r[n].peak / v4[n].peak, err = Math.abs(ratio / (v / 4) - 1); if (err > worst) worst = err;
    if (err > 0.02) fails.push(`${n} at volume ${v}: peak ratio ${ratio.toFixed(3)}, want ${(v / 4).toFixed(3)}`);
  }
  scale[v] = v === 0 ? 'silent' : 'max error ' + (worst * 100).toFixed(2) + '%';
}
await browser.close(); server.close();
const rows = names.map((n) => ({ sound: n, group: soundGroup[n] || (UI.includes(n) ? 'menu' : 'other'), peak5: +db(v5[n].peak).toFixed(1), peak4: +db(v4[n].peak).toFixed(1), rms4: +db(v4[n].rms).toFixed(1), loud4: +v4[n].loud.toFixed(1), secs: +v4[n].active.toFixed(2) }));
rows.push({ sound: 'ambience (10 s)', group: 'bed', peak5: +db(amb5.peak).toFixed(1), peak4: '', rms4: '', loud4: '', secs: 10 });
const order = { quiet: 0, noisy: 1, loud: 2, menu: 3, other: 4, bed: 5 };
rows.sort((a, b) => order[a.group] - order[b.group] || a.loud4 - b.loud4);
console.log('sound        group   peak@5 dBFS  peak@4 dBFS  RMS@4 dBFS  loud@4 (K, 100ms)  active s');
for (const r of rows) console.log(`${r.sound.padEnd(13)}${r.group.padEnd(8)}${String(r.peak5).padStart(10)}${String(r.peak4).padStart(13)}${String(r.rms4).padStart(12)}${String(r.loud4).padStart(18)}${String(r.secs).padStart(10)}`);
console.log('group medians (loud@4):', Object.fromEntries(Object.entries(med).map(([k, v]) => [k, +v.toFixed(1)])));
console.log('volume scaling:', JSON.stringify(scale));
console.log(JSON.stringify({ errors, fails, passed: !fails.length && !errors.length }, null, 1));
if (fails.length || errors.length) process.exit(1);
