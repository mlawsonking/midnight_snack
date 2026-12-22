// A tiny stand-in for the browser (canvas, storage, gamepads, audio, clock), just enough to run the real
// script in index.html in plain node, so the screens, input and storage can be checked without a
// browser. It draws nothing, but the canvas refuses what a real one refuses (negative radii, NaN colours).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

class Emitter {
  constructor() { this.L = {}; }
  addEventListener(t, f) { (this.L[t] ||= []).push(f); }
  fire(type, o = {}) { const e = { type, prevented: false, preventDefault() { this.prevented = true; }, ...o }; for (const f of [...(this.L[type] || [])]) f(e); return e; }
}
function makeCtx(opts) {
  const stack = []; let m = { a: 1, d: 1, e: 0, f: 0 };
  const radius = (n, ...rs) => { for (const r of rs) if (r < 0) throw new RangeError(`IndexSizeError: ${n}: the radius provided (${r}) is negative.`); };
  const grad = (...v) => { if (!v.every(Number.isFinite)) throw new TypeError('gradient: non-finite value'); return { addColorStop(o, c) { if (!(o >= 0 && o <= 1) || /NaN|undefined/.test(c)) throw new RangeError('addColorStop ' + o + ' ' + c); } }; };
  const c = { textAlign: 'left', globalAlpha: 1, texts: [],
    save() { stack.push({ ...m }); }, restore() { if (stack.length) m = stack.pop(); }, setTransform(a, b, cc, d, e, f) { m = { a, d, e, f }; }, getTransform: () => ({ ...m }),
    translate(x, y) { m.e += m.a * x; m.f += m.d * y; }, scale(x, y) { m.a *= x; m.d *= y; }, measureText: (s) => ({ width: String(s).length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    arc(x, y, r) { radius('arc', r); }, ellipse(x, y, rx, ry) { radius('ellipse', rx, ry); }, arcTo(a, b, cc, d, r) { radius('arcTo', r); },
    createLinearGradient: grad, createRadialGradient(x0, y0, r0, x1, y1, r1) { radius('createRadialGradient', r0, r1); return grad(x0, y0, r0, x1, y1, r1); }, fillText(s) { c.texts.push(s); } };
  if (opts.roundRect !== false) c.roundRect = () => {};
  for (const k of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'rect', 'fill', 'stroke', 'clip', 'fillRect', 'strokeRect', 'clearRect', 'rotate', 'setLineDash']) c[k] = () => {};
  return c;
}
// A silent AudioContext. sound.state is 'running' or 'suspended'; sound.queued counts sources started.
function audioClass(sound) {
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(v) { this.value = v; } });
  const node = () => ({ gain: param(), frequency: param(), Q: param(), connect() {}, start() { sound.queued++; }, stop() {} });
  return function () { return { get state() { return sound.state; }, currentTime: 0, sampleRate: 50, destination: {}, async resume() { sound.resumes++; if (sound.allowed) sound.state = 'running'; }, async suspend() { sound.state = 'suspended'; },
    createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createConvolver: node, createBuffer: (n, len) => ({ getChannelData: () => new Float32Array(len) }) }; };
}

// opts: storage (Map or 'blocked'), padsThrow, roundRect (false: an older browser), fullscreen (false: not allowed here),
// audio ('running' | 'suspended': the state a new AudioContext starts in)
export async function boot(root, opts = {}) {
  const win = new Emitter(), doc = new Emitter(), store = opts.storage instanceof Map ? opts.storage : new Map();
  let clock = 1000, raf = null, pads = [];
  const denied = () => { throw new Error('SecurityError: access is denied'); };
  const ctx = makeCtx(opts), canvas = { width: 1920, height: 1080, getContext: () => ctx, getBoundingClientRect: () => ({ width: 1280, height: 720 }) };
  const set = (k, d) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, ...d });
  const full = opts.fullscreen !== false;
  Object.assign(doc, { hidden: false, title: '', fullscreenEnabled: full, fullscreenElement: null, getElementById: () => canvas, documentElement: full ? { requestFullscreen: async () => {} } : { requestFullscreen: async () => denied() } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get: opts.storage === 'blocked' ? denied : () => ({ getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); } }) });
  set('window', { value: win }); set('document', { value: doc }); set('navigator', { value: { getGamepads: () => { if (opts.padsThrow) denied(); return pads; } } });
  set('performance', { value: { now: () => clock } }); set('addEventListener', { value: win.addEventListener.bind(win) }); set('requestAnimationFrame', { value: (f) => { raf = f; return 1; } });
  const sound = { state: opts.audio || 'running', allowed: opts.audio !== 'suspended', queued: 0, resumes: 0 };
  set('AudioContext', { value: opts.audio ? audioClass(sound) : undefined });
  // the page's own script, with its imports pointed at this folder (a fresh copy of every module per boot)
  const js = /<script type="module">([\s\S]*?)<\/script>/.exec(readFileSync(join(root, 'index.html'), 'utf8'))[1];
  const tag = '?boot=' + Math.random();
  await import('data:text/javascript,' + encodeURIComponent(js.replace(/from '\.\/(src\/[\w.]+)'/g, (_, f) => `from '${pathToFileURL(join(root, f)).href}${/render|engine|config/.test(f) ? '' : tag}'`)));
  return {
    game: win.__game, doc, win, ctx, store, sound,
    frames(n, ms = 1000 / 60) { for (let i = 0; i < n; i++) { clock += ms; const f = raf; raf = null; if (!f) throw new Error('the animation loop has stopped'); f(clock); } },
    // frames until a screen shows (or null after `max` frames)
    until(screen, max = 6000, ms = 50) { for (let i = 0; i < max; i++) { if (win.__game.screen === screen) return i; this.frames(1, ms); } return null; },
    down(key, o = {}) { return win.fire('keydown', { key, repeat: false, ...o }); }, up(key) { return win.fire('keyup', { key }); },
    tap(key) { this.down(key); this.up(key); this.frames(1); },
    hold(key, ms) { this.down(key); this.frames(Math.ceil(ms / 50), 50); this.up(key); this.frames(1); },
    hide(on) { doc.hidden = on; doc.fire('visibilitychange'); }, wait(ms) { clock += ms; },
    pads(list) { pads = list; }, pad: (pressed = [], axes = [0, 0]) => ({ axes, buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })) }),
    // from the title into a house, past its intro
    enter(i) { this.frames(2); this.tap('Enter'); this.tap('Enter'); while (win.__game.pickerSel !== i + 1) this.tap('ArrowRight'); this.tap('Enter'); if (win.__game.screen === 'intro') this.tap('Enter'); },
    toSlot(k) { while (win.__game.ui.trayList[win.__game.ui.tray] !== k) this.tap('ArrowRight'); },
    put(type, x, y) { this.toSlot(type); this.tap('Enter'); const u = win.__game.ui; const at = () => u.cells[u.cellIdx]; let n = 0; while (!(at() && at().x === x && at().y === y)) { if (n++ > 200) throw new Error('no such cell'); this.tap('ArrowRight'); } this.tap('Enter'); },
    go() { this.toSlot('go'); this.hold('Enter', 1100); },
  };
}
