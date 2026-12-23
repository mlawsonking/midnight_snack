import { createState, step, legalPlacements, place, undo, startRun, runToEnd, stateHash, resetRun, hint, routeOf, levelList, explain, tourStops, reaction, LEVEL_1, LEVEL_LIST, PART_TYPES } from '../src/engine.js';
import { readFileSync } from 'node:fs';
import { pickerLayout, pickerPages, pickerPageOf, pickerIndex, parPips, SAFE } from '../src/render.js';
import { sfx, eventSound } from '../src/audio.js';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { boot } from './dom-stub.mjs';

const run = (seed, n) => { let s = createState(seed); for (let i = 0; i < n; i++) s = step(s); return JSON.stringify(s); };
try {
  assert.deepEqual(JSON.parse(run(42, 50)), JSON.parse(run(42, 50)), 'same seed must match');
  assert.equal(JSON.parse(run(42, 50)).tick, 50);
  let differs = false;
  for (let s = 1; s < 20 && !differs; s++) if (run(s, 5) !== run(s + 100, 5)) differs = true;
  assert.ok(differs, 'different seeds must differ');
  const src = readFileSync(fileURLToPath(new URL('../src/engine.js', import.meta.url)), 'utf8')
    .replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const bad of ['document', 'window', 'canvas', 'Math.random', 'Date', 'import ', 'navigator'])
    assert.ok(!src.includes(bad), 'engine.js must not contain ' + bad);

  // --- placement ---
  const s0 = createState(7);
  const legal = legalPlacements(s0);
  assert.ok(legal.length > 0, 'some legal placements');
  const s1 = place(s0, { type: 'dot', x: 0, y: 1 });
  assert.notEqual(s1, s0); assert.equal(s1.parts.length, 1); assert.equal(s1.inventory.dot, 0); assert.equal(s1.turn, 1);
  assert.equal(s0.parts.length, 0, 'place must not mutate input');
  const h1 = stateHash(s1);
  for (const bad of [{ type: 'dot', x: 0, y: 1 }, { type: 'rampR', x: 7, y: 1 }, { type: 'rampR', x: 1, y: 1 }, { type: 'rampR', x: 2, y: 0 }, { type: 'string', x: 2, y: 1 }, { type: 'nope', x: 2, y: 1 }, { type: 'rampR', x: 99, y: 1 }]) {
    assert.equal(place(s1, bad), s1, 'illegal placement rejected: ' + JSON.stringify(bad));
  }
  assert.equal(stateHash(s1), h1, 'state unchanged after rejections');
  assert.equal(place(s1, { type: 'dot', x: 5, y: 1 }), s1, 'inventory limit (one dot)');
  let inv = place(place(s1, { type: 'rampR', x: 2, y: 1 }), { type: 'rampR', x: 4, y: 1 });
  assert.equal(inv.inventory.rampR, 0);
  assert.equal(place(inv, { type: 'rampR', x: 5, y: 1 }), inv, 'inventory limit (two rampR)');
  assert.ok(!legalPlacements(inv).some((p) => p.type === 'rampR'), 'legalPlacements honours inventory');
  for (const p of legal) assert.notEqual(place(s0, p), s0, 'every listed placement is accepted');
  // --- undo ---
  const u0 = place(place(s0, { type: 'dot', x: 0, y: 1 }), { type: 'string', x: 5, y: 1 }); // p0 dot, p1 string
  const u1 = undo(u0, 0);
  assert.equal(u1.parts.length, 1); assert.equal(u1.parts[0].type, 'string'); assert.equal(u1.inventory.dot, 1); assert.equal(u1.turn, 0);
  assert.equal(undo(u1, 0), u1, 'nothing left to undo for player 0');
  const u2 = undo(undo(u0, 1), 0); assert.equal(u2.parts.length, 0); assert.deepEqual(u2.inventory, createState(7).inventory, 'undo all refunds inventory');
  assert.equal(undo(startRun(u0), 0).phase, 'run', 'no undo during run');
  // --- runs, routes and determinism ---
  const build = (list) => list.reduce((s, [t, x]) => { const n = place(s, { type: t, x, y: 1 }); assert.notEqual(n, s, 'setup placement ' + t + x); return n; }, createState(3));
  const routes = { dog: [['dot', 0], ['string', 5]], roll: [['dot', 0], ['rampR', 2], ['rampR', 4], ['string', 5]], baby: [['dot', 0], ['rampR', 2], ['rampR', 5]] };
  for (const [name, list] of Object.entries(routes)) {
    const r = runToEnd(build(list));
    assert.equal(r.result, 'win', name + ' route wins'); assert.ok(r.noise <= LEVEL_1.budget);
    assert.equal(r.state.phase, 'done');
  }
  const woke = runToEnd(build([['dot', 0]]));
  assert.equal(woke.result, 'woke'); assert.equal(woke.failedEvent.type, 'cry'); assert.ok(woke.failedAtTick > 0); assert.ok(woke.noise > LEVEL_1.budget);
  assert.equal(runToEnd(createState(3)).result, 'stuck');
  assert.equal(runToEnd(build([['dot', 0], ['rampR', 2], ['rampL', 5]])).result, 'timeout');
  const ref = build(routes.baby); const refHash = stateHash(runToEnd(ref).state);
  for (let i = 0; i < 100; i++) assert.equal(stateHash(runToEnd(ref).state), refHash, 'identical run ' + i);
  let a = startRun(ref), b = startRun(ref);
  while (a.phase === 'run') { a = step(a); b = step(b); assert.equal(stateHash(a), stateHash(b)); }
  // after a failed run the machine stays as built and the failure is kept for marking
  const back = resetRun(woke.state);
  assert.equal(back.phase, 'build'); assert.equal(back.parts.length, 1); assert.equal(back.lastFailure.result, 'woke'); assert.equal(back.lastFailure.cause.type, 'creak');
  assert.equal(runToEnd(place(back, { type: 'string', x: 5, y: 1 })).result, 'win', 'continue building after failure');

  // --- Milestone 2 + teaching pass: four houses (the teaching house first; createState defaults to the cottage) ---
  const list = levelList();
  assert.equal(list.length, 8, 'eight houses (Milestone 4)');
  assert.deepEqual(list.map((l) => l.id), ['littlehouse', 'cottage', 'tallhouse', 'bighouse', 'crookedhouse', 'towerhouse', 'millhouse', 'moonhouse']);
  assert.equal(createState(1).levelId, 'cottage', 'default level is still the cottage');
  assert.ok(list[3].budget < list[1].budget && list[3].budget < list[2].budget, 'the big house has the tightest budget of the M2 houses');
  assert.equal(createState(1, 2).levelId, 'tallhouse'); assert.equal(createState(1, 'bighouse').levelId, 'bighouse'); assert.equal(createState(1, LEVEL_LIST[3]).levelId, 'bighouse');
  for (const n of [1, 2, 3, 4]) assert.equal(createState(1, 0, { players: n }).players, n);
  assert.equal(createState(1, 0, { players: 9 }).players, 4);
  const one = place(createState(1, 0, { players: 1 }), { type: 'dot', x: 0, y: 1 }); assert.equal(one.turn, 0, 'one player keeps the turn');
  const mk = (li, ps) => ps.reduce((s, p) => { const n = place(s, p); assert.notEqual(n, s, 'legal ' + JSON.stringify(p)); return n; }, createState(5, li));
  for (let li = 1; li < 4; li++) {
    const L = LEVEL_LIST[li];
    const tags = new Set();
    for (const sol of L.solutions) {
      const r = runToEnd(mk(li, sol));
      assert.equal(r.result, 'win', L.id + ' listed solution wins'); assert.ok(r.noise <= L.budget);
      tags.add(routeOf(r.state));
      const h = stateHash(r.state);
      for (let i = 0; i < 100; i++) assert.equal(stateHash(runToEnd(mk(li, sol)).state), h, L.id + ' deterministic');
    }
    assert.ok(tags.size >= (li === 3 ? 3 : 2), L.id + ' has distinct routes: ' + [...tags].join(' | '));
    assert.notEqual(runToEnd(createState(1, li)).result, 'win', L.id + ' empty house fails');
    const h0 = hint(createState(1, li));
    assert.ok(h0 && place(createState(1, li), h0) !== createState(1, li), L.id + ' hint is a legal placement');
  }
  // house 2: both floors buildable, the cookie tumbles down the stairs, the grown-up uses them
  assert.ok(legalPlacements(createState(1, 2)).some((p) => p.y === 0) && legalPlacements(createState(1, 2)).some((p) => p.y === 1));
  assert.equal(place(createState(1, 2), { type: 'rampR', x: 4, y: 0 }).parts.length, 0, 'no building on the stair head');
  const pr = runToEnd(mk(2, LEVEL_LIST[2].solutions[2])).state;
  assert.ok(pr.events.some((e) => e.type === 'tumble' && e.who === 'cookie'), 'cookie tumbles down the stairs');
  assert.ok(pr.events.some((e) => e.type === 'stairs' && e.who === 'parent'), 'grown-up walks down the stairs');
  // house 3: tight budget and interfering parts
  const noisy = runToEnd(mk(3, [{ type: 'dot', x: 0, y: 0 }]));
  assert.equal(noisy.result, 'woke', 'dot alone is too noisy in the big house');
  const wrong = runToEnd(mk(3, [...LEVEL_LIST[3].solutions[0], { type: 'ball', x: 1, y: 1 }]));
  assert.notEqual(wrong.result, 'win'); assert.equal(wrong.state.events.find((e) => e.type === 'pickUp').what.slice(0, 4), 'ball', 'the dog fetches the wrong thing');
  // toy mouse: the cat chases it, it competes with the red dot, the nearer lure wins
  const lured = runToEnd(mk(3, [{ type: 'dot', x: 0, y: 0 }, { type: 'mouse', x: 10, y: 0 }]));
  assert.ok(lured.state.events.some((e) => e.type === 'squeak'), 'cat catches the mouse');
  assert.ok(!lured.state.jar.tipped, 'a nearer mouse pulls the cat away from the dot and the jar');
  const far = runToEnd(mk(3, [{ type: 'dot', x: 6, y: 0 }, { type: 'mouse', x: 3, y: 0 }]));
  assert.ok(far.state.jar.tipped && !far.state.events.some((e) => e.type === 'squeak'), 'a nearer red dot beats a farther mouse');
  const mo = runToEnd(mk(3, LEVEL_LIST[3].solutions[2])).state;
  assert.ok(mo.events.some((e) => e.type === 'jarTip' && e.who.indexOf('mouse') === 0), 'a rolling toy mouse can tip the jar');

  // --- teaching pass ---
  // house 1 (teaching house): the red dot by the jar alone wins; every other single piece does not
  const teach = createState(1, 0);
  assert.ok(Object.values(teach.inventory).reduce((a, b) => a + b, 0) <= 2, 'one or two parts in the tray');
  let singleWins = 0;
  for (const pl of legalPlacements(teach)) {
    const r = runToEnd(place(teach, pl));
    if (pl.type === 'dot' && pl.x === 0) { assert.equal(r.result, 'win', 'the dot alone wins'); assert.equal(routeOf(r.state), 'tip:cat door:none carry:dog'); }
    else assert.notEqual(r.result, 'win', 'single ' + JSON.stringify(pl) + ' must not win');
    if (r.result === 'win') singleWins++;
  }
  assert.equal(singleWins, 1, 'exactly one single-piece win');
  assert.notEqual(runToEnd(teach).result, 'win', 'empty teaching house fails');
  assert.deepEqual(hint(teach), { type: 'dot', x: 0, y: 1 }, 'teaching hint is the dot by the jar');
  // explain(): the link that never happened
  assert.equal(explain(teach), null, 'no explanation before a run');
  const ramp1 = explain(runToEnd(place(createState(1, 1), { type: 'rampR', x: 2, y: 1 })).state); // the playtest case
  assert.equal(ramp1.result, 'stuck'); assert.equal(ramp1.reason, 'catAsleep'); assert.equal(ramp1.bubble, 'cat');
  assert.deepEqual([ramp1.x, ramp1.y, ramp1.spot.x, ramp1.spot.y], [1, 1, 0, 1], 'bubble on the cat, spotlight on the jar');
  const far1 = explain(runToEnd(place(teach, { type: 'dot', x: 4, y: 1 })).state);
  assert.equal(far1.reason, 'catMissedJar'); assert.equal(far1.bubble, 'cat');
  const roll1 = explain(runToEnd(mk(1, [{ type: 'dot', x: 0, y: 1 }, { type: 'rampR', x: 2, y: 1 }])).state);
  assert.equal(roll1.reason, 'cookieStopped'); assert.equal(roll1.bubble, 'dog'); assert.deepEqual(roll1.spot, { x: 5, y: 1 });
  const door1 = explain(runToEnd(mk(1, [{ type: 'dot', x: 0, y: 1 }, { type: 'rampR', x: 2, y: 1 }, { type: 'rampR', x: 4, y: 1 }])).state);
  assert.equal(door1.reason, 'closedDoor', 'the cookie stops at the closed kids door'); assert.equal(door1.bubble, 'door');
  const woke1 = explain(woke.state);
  assert.equal(woke1.result, 'woke'); assert.equal(woke1.reason, 'noiseWokeBaby'); assert.equal(woke1.bubble, 'door'); assert.equal(woke1.event.type, 'creak');
  assert.equal(woke1.also.bubble, 'baby', 'the crying baby is the second link');
  const bigLoud = explain(noisy.state); assert.equal(bigLoud.reason, 'loudDoor'); assert.equal(bigLoud.bubble, 'door');
  const loop1 = explain(runToEnd(build([['dot', 0], ['rampR', 2], ['rampL', 5]])).state); assert.equal(loop1.result, 'timeout'); assert.ok(loop1.reason);
  const wrong1 = explain(wrong.state); assert.ok(wrong1.result !== 'win' && wrong1.bubble);
  assert.equal(explain(runToEnd(place(teach, { type: 'dot', x: 0, y: 1 })).state).reason, 'win');
  // tour stops and ghost reactions come from level data
  assert.deepEqual(tourStops(teach).map((t) => t.bubble), ['cat', 'dog', 'meter']);
  assert.deepEqual(tourStops(createState(1, 1)).map((t) => t.bubble), ['cat', 'tip', 'dog', 'door', 'baby', 'meter']);
  assert.equal(tourStops(createState(1, 3))[0].bubble, 'catMouse');
  assert.equal(reaction(teach, { type: 'dot', x: 0, y: 1 }).bubble, 'cat');
  assert.equal(reaction(teach, { type: 'rampR', x: 2, y: 1 }), null);
  assert.equal(reaction(createState(1, 1), { type: 'string', x: 5, y: 1 }).bubble, 'door');
  assert.equal(reaction(createState(1, 1), { type: 'ball', x: 4, y: 1 }).bubble, 'dog');
  assert.equal(reaction(createState(1, 1), { type: 'dot', x: 6, y: 1 }), null, 'the cat cannot see past the closed door');
  assert.equal(reaction(createState(1, 3), { type: 'mouse', x: 4, y: 0 }).bubble, 'catMouse');
  // --- Milestone 3: the door wedge, houses 5 and 6, par ---
  assert.equal(PART_TYPES[PART_TYPES.length - 2], 'wedge', 'wedge is the Milestone 3 part type');
  for (let li = 0; li < 4; li++) assert.ok(!legalPlacements(createState(1, li)).some((p) => p.type === 'wedge'), 'no wedge in the four older houses');
  const H5 = 4, H6 = 5;
  const run5 = (ps) => runToEnd(mk(H5, ps.map(([t, x]) => ({ type: t, x, y: 1 }))));
  const run6 = (ps) => runToEnd(mk(H6, ps.map(([t, x]) => ({ type: t, x, y: 1 }))));
  // placement: only beside a door (open or closed), never on a bed, the jar or the kids' bed
  const w5 = legalPlacements(createState(1, H5)).filter((p) => p.type === 'wedge').map((p) => p.x).sort((a, b) => a - b);
  assert.deepEqual(w5, [2, 6, 8], 'crooked house wedge spots: beside the kids door, the hall door, the nursery door');
  assert.equal(place(createState(1, H5), { type: 'wedge', x: 4, y: 1 }).parts.length, 0, 'no wedge away from a door');
  assert.equal(place(createState(1, H5), { type: 'wedge', x: 7, y: 1 }).parts.length, 0, 'no wedge on the dog bed');
  assert.equal(place(createState(1, H5), { type: 'wedge', x: 6, y: 1 }).parts[0].door, 'hallDoor', 'the wedge belongs to its door');
  // rule 1: a rolling item entering a wedge cell stops there quietly
  const soft = run5([['dot', 3], ['rampR', 5], ['wedge', 6]]);
  assert.equal(soft.result, 'win', 'wedge by the hall door stops the cookie beside the dog');
  const ws = soft.state.events.find((e) => e.type === 'wedgeStop');
  assert.ok(ws && ws.who === 'cookie' && ws.x === 6 && ws.noise === 0, 'wedgeStop: cookie, cell 6, no noise');
  assert.ok(!soft.state.events.some((e) => e.type === 'thud'), 'no thud with the wedge');
  assert.ok(routeOf(soft.state).endsWith(' wedge'), 'route tag names the wedge');
  const loud = run5([['dot', 3], ['rampR', 5]]);
  assert.ok(loud.state.events.some((e) => e.type === 'thud' && e.who === 'cookie') && loud.state.events.some((e) => e.type === 'cry'), 'without the wedge the cookie thuds and the baby cries');
  // rule 2: a wedged closed door stays shut: the grown-up and the dog rattle it once, a string rattles it
  const lock5 = run5([['dot', 3], ['rampR', 5], ['wedge', 2]]);
  assert.notEqual(lock5.result, 'win', 'interference: a wedge on the kids door locks everyone out');
  assert.ok(!lock5.state.doors.find((d) => d.id === 'kidsDoor').open, 'the wedged kids door never opened');
  assert.ok(!lock5.state.events.some((e) => e.type === 'creak' || e.type === 'doorOpen'), 'nobody opened it');
  // a rattle that tips the meter is named (test-only copy with one more face of budget)
  let rb = createState(1, Object.assign({}, LEVEL_LIST[H5], { id: 'crookedtest6', budget: 6, noise: undefined }));
  for (const p of [{ type: 'dot', x: 3, y: 1 }, { type: 'rampR', x: 5, y: 1 }, { type: 'wedge', x: 2, y: 1 }]) rb = place(rb, p);
  const rr6 = runToEnd(rb);
  const ex5 = explain(rr6.state);
  assert.equal(ex5.result, 'woke'); assert.equal(ex5.reason, 'wedgeRattle'); assert.equal(ex5.bubble, 'wedge'); assert.equal(rr6.failedEvent.type, 'rattle');
  const lock6 = run6([['dot', 8], ['rampL', 7], ['string', 6], ['wedge', 5]]);
  assert.equal(lock6.result, 'stuck', 'interference: a wedge on the kitchen door beats the string');
  assert.ok(lock6.state.events.some((e) => e.type === 'rattle' && e.who === 'string') && !lock6.state.events.some((e) => e.type === 'stringPull'), 'the string rattles instead of opening the door');
  const ex6 = explain(lock6.state);
  assert.equal(ex6.reason, 'doorWedged'); assert.equal(ex6.bubble, 'wedge'); assert.equal(ex6.event.who, 'kitchenDoor');
  // a dog that meets a wedged door waits there and never noses it open
  // (a test-only copy of the crooked house with a huge budget, so the run lasts until the dog arrives)
  const roomy = Object.assign({}, LEVEL_LIST[H5], { id: 'crookedtest', budget: 99, noise: undefined });
  let dl = createState(1, roomy);
  for (const p of [{ type: 'dot', x: 3, y: 1 }, { type: 'rampR', x: 5, y: 1 }, { type: 'wedge', x: 2, y: 1 }]) dl = place(dl, p);
  const dogLock = runToEnd(dl);
  assert.equal(dogLock.result, 'stuck', 'the dog waits at the wedged door');
  assert.ok(dogLock.state.events.some((e) => e.type === 'rattle' && e.who === 'dog') && !dogLock.state.events.some((e) => e.type === 'creak'), 'the dog rattles once and never creaks a wedged door');
  assert.equal(dogLock.state.creatures.find((c) => c.id === 'dog').carrying, 'cookie');
  const rat = dogLock.state.events.filter((e) => e.type === 'rattle');
  assert.ok(rat.length >= 1 && rat.every((e) => e.noise === 1), 'rattle has noise 1');
  for (const who of new Set(rat.map((e) => e.who))) assert.equal(rat.filter((e) => e.who === who).length, 1, who + ' rattles once');
  const exd = explain(dogLock.state); assert.equal(exd.reason, 'doorWedged'); assert.equal(exd.bubble, 'wedge'); assert.equal(exd.event.who, 'kidsDoor');
  // explain: the wedge stopped the cookie where nobody fetches it; the wedge stopped the toy mouse meant for the jar
  const short6 = explain(run6([['dot', 8], ['rampL', 7], ['string', 6], ['rampL', 4], ['wedge', 1]]).state);
  assert.equal(short6.reason, 'wedgeStopped'); assert.equal(short6.bubble, 'wedge'); assert.deepEqual(short6.spot, { x: 1, y: 1 });
  const mouse6 = explain(run6([['rampL', 11], ['mouse', 11], ['wedge', 10]]).state);
  assert.equal(mouse6.reason, 'wedgeStopped', 'the wedge stopped the mouse before the jar'); assert.equal(mouse6.bubble, 'wedge');
  // a wedge by the open nursery door keeps a fast cookie out of the crib
  const crib = run6([['dot', 8], ['rampL', 7], ['string', 6], ['rampL', 4]]);
  assert.notEqual(crib.result, 'win', 'without the wedge the fast cookie rolls past the dog');
  assert.equal(run6([['dot', 8], ['rampL', 7], ['string', 6], ['rampL', 4], ['wedge', 2]]).result, 'win', 'the wedge holds it by the dog');
  // houses 5 and 6: listed solutions win, distinct routes, a wedge route, empty fails, hints, determinism
  for (const li of [H5, H6]) {
    const L = LEVEL_LIST[li];
    const tags = new Set(); let atPar = false;
    for (const sol of L.solutions) {
      const r = runToEnd(mk(li, sol));
      assert.equal(r.result, 'win', L.id + ' listed solution wins: ' + JSON.stringify(sol)); assert.ok(r.noise <= L.budget);
      tags.add(routeOf(r.state));
      if (sol.length === L.par) atPar = true;
      const h = stateHash(r.state);
      for (let i = 0; i < 100; i++) assert.equal(stateHash(runToEnd(mk(li, sol)).state), h, L.id + ' deterministic');
    }
    assert.ok(tags.size >= 2, L.id + ' distinct routes: ' + [...tags].join(' | '));
    assert.ok([...tags].some((t) => t.indexOf('wedge') >= 0), L.id + ' has a wedge route');
    assert.ok(atPar, L.id + ' has a listed solution with exactly par pieces');
    assert.notEqual(runToEnd(createState(1, li)).result, 'win', L.id + ' empty house fails');
    const h0 = hint(createState(1, li));
    assert.ok(h0 && place(createState(1, li), h0) !== createState(1, li), L.id + ' hint is a legal placement');
    assert.ok(tourStops(createState(1, li)).some((t) => t.bubble === 'wedge'), L.id + ' tour shows the wedge habit');
  }
  // par: stored in level data, equal to the solver's minimum (no smaller winning set exists)
  assert.deepEqual(list.map((l) => l.par).slice(0, 6), [1, 2, 3, 3, 3, 3], 'par per house (Milestone 3 houses)');
  assert.equal(run5([['dot', 2], ['rampR', 5]]).result === 'win', false, 'the crooked house needs its wedge');
  for (const li of [0, 1, H5, H6]) { // exhaustive check below par for the smaller houses
    const L = LEVEL_LIST[li], base = createState(1, li, { players: 1 }), cands = legalPlacements(base);
    const below = (s, from, k) => { if (k === 0) return runToEnd(s).result === 'win'; for (let i = from; i < cands.length; i++) { const n = place(s, cands[i]); if (n !== s && below(n, i + 1, k - 1)) return true; } return false; };
    for (let k = 0; k < L.par; k++) assert.ok(!below(base, 0, k), L.id + ' cannot be won with ' + k + ' pieces');
  }
  // ghost reaction and tour stop for the wedge
  assert.deepEqual(reaction(createState(1, H5), { type: 'wedge', x: 6, y: 1 }), { bubble: 'wedge', who: 'hallDoor', x: 6, y: 1 });
  assert.equal(reaction(createState(1, H6), { type: 'wedge', x: 2, y: 1 }).who, 'nurseryDoor');
  assert.deepEqual(tourStops(createState(1, 1)).map((t) => t.bubble), ['cat', 'tip', 'dog', 'door', 'baby', 'meter'], 'older tours unchanged');
  // random setups with wedges are deterministic
  for (const li of [H5, H6]) {
    let seed = 99 + li;
    const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
    for (let k = 0; k < 30; k++) {
      let st = createState(k, li);
      for (let i = 0; i < 5; i++) { const lp = legalPlacements(st); if (!lp.length) break; st = place(st, lp[Math.floor(rnd() * lp.length)]); }
      const h = stateHash(runToEnd(st).state);
      for (let j = 0; j < 10; j++) assert.equal(stateHash(runToEnd(st).state), h, 'random setup deterministic');
    }
  }

  // --- Milestone 4: the basket lift, houses 7 and 8 ---
  assert.equal(PART_TYPES[PART_TYPES.length - 1], 'basket', 'basket is the new part type, added last');
  const H7 = 6, H8 = 7;
  for (let li = 0; li < 6; li++) assert.ok(!legalPlacements(createState(1, li)).some((p) => p.type === 'basket'), 'no basket in the six older houses');
  for (let li = 0; li < 6; li++) assert.equal(createState(1, li).lifted, undefined, 'older houses keep their state shape');
  const run7 = (ps) => runToEnd(mk(H7, ps.map(([t, x]) => ({ type: t, x, y: 1 }))));
  const run8 = (ps) => runToEnd(mk(H8, ps.map(([t, x]) => ({ type: t, x, y: 1 }))));
  // placement: on a floor with a floor above, never under a stair head or the jar, never on a bed / jar / goal / stair head
  const b7 = legalPlacements(createState(1, H7)).filter((p) => p.type === 'basket');
  assert.ok(b7.length > 0 && b7.every((p) => p.y === 1), 'basket spots are on the ground floor');
  assert.ok(!b7.some((p) => p.x === 2), 'never under the stair head (x 2)');
  assert.ok(!b7.some((p) => p.x === 1 || p.x === 5 || p.x === 6 || p.x === 9), 'never on a bed or the jar');
  const tall = Object.assign({}, LEVEL_LIST[2], { id: 'tallbasket', inventory: { basket: 1 }, noise: undefined });
  const tb = legalPlacements(createState(1, tall)).filter((p) => p.type === 'basket');
  assert.ok(tb.length > 0 && tb.every((p) => p.y === 1) && !tb.some((p) => p.x === 0 || p.x === 4), 'test house: never under the jar (0,0) or the stair head (4,0), never on the top floor');
  // rule: the first item rolling in rises one floor (lift, noise 1) and keeps rolling; once only
  const up7 = run7([['dot', 6], ['rampL', 7], ['basket', 4]]);
  assert.equal(up7.result, 'win', 'the basket lifts the cookie into the kids room');
  const lf = up7.state.events.filter((e) => e.type === 'lift');
  assert.equal(lf.length, 1); assert.ok(lf[0].who === 'cookie' && lf[0].x === 4 && lf[0].y === 0 && lf[0].noise === 1, 'lift event: cookie, to (4,0), noise 1');
  assert.ok(up7.state.items[0].x === 3 && up7.state.items[0].y === 0, 'it rolled on upstairs to the kids bed');
  assert.ok(routeOf(up7.state).endsWith(' lift'), 'route tag names the lift');
  assert.equal(run7([['dot', 6], ['rampL', 7]]).result === 'win', false, 'without the basket (or a second ramp) the cookie just sits');
  // interference: a ball reaches the basket first and takes it up; the cookie is left behind
  const took = run7([['dot', 6], ['rampL', 7], ['basket', 4], ['rampR', 3], ['ball', 3]]);
  assert.notEqual(took.result, 'win', 'interference: the ball takes the basket');
  const tl = took.state.events.filter((e) => e.type === 'lift');
  assert.equal(tl.length, 1, 'the basket lifts only once'); assert.equal(tl[0].who.slice(0, 4), 'ball');
  const ext = explain(took.state);
  assert.equal(ext.reason, 'liftTaken'); assert.equal(ext.bubble, 'lift'); assert.deepEqual([ext.x, ext.y], [4, 1]);
  // a second item rolls straight through the empty cell after the basket went up
  assert.ok(took.state.items[0].y === 1, 'the cookie stays downstairs');
  // the dog route in house 7 (no lift)
  const dog7 = run7([['dot', 6], ['rampL', 7], ['rampL', 4]]);
  assert.equal(dog7.result, 'win'); assert.equal(routeOf(dog7.state), 'tip:cat door:dog carry:dog');
  // house 8: the wedge is a trap: on the kitchen door it beats the string
  const trap8 = run8([['dot', 8], ['rampL', 7], ['string', 6], ['basket', 4], ['wedge', 5]]);
  assert.notEqual(trap8.result, 'win', 'a wedge on the kitchen door beats the string');
  assert.equal(explain(trap8.state).reason, 'doorWedged');
  // house 8: a mouse rolled into the crib calls the grown-up, who opens the kitchen door quietly
  const par8 = run8([['rampL', 8], ['rampL', 3], ['mouse', 3], ['basket', 5]]);
  assert.equal(par8.result, 'win'); assert.ok(par8.state.events.some((e) => e.type === 'doorOpen' && e.who === 'parent'), 'the grown-up opened a door on the way');
  // houses 7 and 8: listed solutions win (100 identical hashes), >= 2 routes, a par solution, empty fails, hints, tour, reaction
  for (const li of [H7, H8]) {
    const L = LEVEL_LIST[li];
    const tags = new Set(); let atPar = false;
    for (const sol of L.solutions) {
      const r = runToEnd(mk(li, sol));
      assert.equal(r.result, 'win', L.id + ' listed solution wins: ' + JSON.stringify(sol)); assert.ok(r.noise <= L.budget);
      tags.add(routeOf(r.state));
      if (sol.length === L.par) atPar = true;
      const h = stateHash(r.state);
      for (let i = 0; i < 100; i++) assert.equal(stateHash(runToEnd(mk(li, sol)).state), h, L.id + ' deterministic');
    }
    assert.ok(tags.size >= 2, L.id + ' distinct routes: ' + [...tags].join(' | '));
    assert.ok([...tags].some((t) => t.indexOf('lift') >= 0), L.id + ' has a lift route');
    assert.ok([...tags].some((t) => t.indexOf('carry:dog') >= 0), L.id + ' has a dog route');
    assert.ok(atPar, L.id + ' has a listed solution with exactly par pieces');
    assert.notEqual(runToEnd(createState(1, li)).result, 'win', L.id + ' empty house fails');
    const h0 = hint(createState(1, li));
    assert.ok(h0 && place(createState(1, li), h0) !== createState(1, li), L.id + ' hint is a legal placement');
    assert.ok(tourStops(createState(1, li)).some((t) => t.bubble === 'lift'), L.id + ' tour shows the lift habit');
    const bs = legalPlacements(createState(1, li)).find((p) => p.type === 'basket');
    assert.deepEqual(reaction(createState(1, li), bs), { bubble: 'lift', who: 'basket', x: bs.x, y: bs.y }, L.id + ' basket ghost shows the lift bubble');
    let seed = 7 + li; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
    for (let k = 0; k < 30; k++) {
      let st = createState(k, li);
      for (let i = 0; i < 5; i++) { const lp = legalPlacements(st); if (!lp.length) break; st = place(st, lp[Math.floor(rnd() * lp.length)]); }
      const h = stateHash(runToEnd(st).state);
      for (let j = 0; j < 10; j++) assert.equal(stateHash(runToEnd(st).state), h, 'random setup deterministic');
    }
  }
  // house 8 is the finale: the highest par; its routes use the lift, a string, a creature door, the dog and both lures
  assert.deepEqual(list.map((l) => l.par).slice(6), [3, 4], 'par for houses 7 and 8');
  assert.equal(Math.max(...list.map((l) => l.par)), list[H8].par, 'house 8 has the highest par');
  const tags8 = LEVEL_LIST[H8].solutions.map((sol) => routeOf(runToEnd(mk(H8, sol)).state)).join(' | ');
  for (const w of ['lift', 'door:string', 'door:dog', 'door:parent', 'carry:dog', 'mouse']) assert.ok(tags8.indexOf(w) >= 0, 'house 8 routes include ' + w + ': ' + tags8);
  assert.ok(LEVEL_LIST[H8].solutions.some((sol) => sol.some((p) => p.type === 'dot')), 'house 8 has a red-dot route');
  // par is the minimum: no smaller winning set (exhaustive below par)
  for (const li of [H7, H8]) {
    const L = LEVEL_LIST[li], base = createState(1, li, { players: 1 }), cands = legalPlacements(base);
    const below = (s, from, k) => { if (k === 0) return runToEnd(s).result === 'win'; for (let i = from; i < cands.length; i++) { const n = place(s, cands[i]); if (n !== s && below(n, i + 1, k - 1)) return true; } return false; };
    for (let k = 0; k < L.par; k++) assert.ok(!below(base, 0, k), L.id + ' cannot be won with ' + k + ' pieces');
  }
  // --- Milestone 5: picker layout (pages of three big house cards; players, settings, title in a top strip) ---
  {
    const nH = LEVEL_LIST.length, ix = pickerIndex(nH), pages = pickerPages(nH);
    assert.equal(pages, 3, 'three picker pages'); assert.deepEqual(ix, { players: 0, settings: nH + 1, title: nH + 2, count: nH + 3 });
    const seenHouses = new Set();
    for (let pg = 0; pg < pages; pg++) {
      const cards = pickerLayout(nH, pg);
      for (const c of cards) {
        const k = 1.04; // the selected card grows a little
        assert.ok(c.x - c.w * k / 2 >= SAFE.x0 && c.x + c.w * k / 2 <= SAFE.x1 && c.y - c.h * k / 2 >= SAFE.y0 && c.y + c.h * k / 2 <= SAFE.y1, 'card inside the safe rect: ' + JSON.stringify(c));
        if (c.kind === 'house') { assert.ok(c.w >= 212 && c.h >= 226, 'house card at least Milestone 3 size'); seenHouses.add(c.i); assert.equal(pickerPageOf(c.sel, nH, 0), pg, 'house on its page'); }
        else assert.ok(c.w >= 120 && c.h >= 80, 'strip card at least 120x80');
      }
      for (const a of cards) for (const b of cards) if (a !== b) assert.ok(Math.abs(a.x - b.x) * 2 >= a.w + b.w || Math.abs(a.y - b.y) * 2 >= a.h + b.h, 'cards do not overlap');
    }
    assert.equal(seenHouses.size, nH, 'every house is on a page');
    // left/right goes round every card once; a house selection shows its page, other cards keep the page
    let sel = 0, page = 0; const order = [];
    for (let i = 0; i < ix.count; i++) { order.push(sel); sel = (sel + 1) % ix.count; page = pickerPageOf(sel, nH, page); if (sel >= 1 && sel <= nH) assert.ok(pickerLayout(nH, page).some((c) => c.sel === sel), 'selected house drawn'); }
    assert.deepEqual(order, Array.from({ length: ix.count }, (_, i) => i), 'right visits players, houses 1..8, settings, title');
    assert.equal(pickerPageOf(ix.title, nH, 2), 2, 'the title card keeps the page');
  }
  // --- Milestone 5: par pips (the blue-star target while building and on the win screen) ---
  assert.deepEqual(parPips(3, 0), ['empty', 'empty', 'empty']);
  assert.deepEqual(parPips(3, 2), ['filled', 'filled', 'empty']);
  assert.deepEqual(parPips(3, 3), ['filled', 'filled', 'filled']);
  assert.deepEqual(parPips(2, 4), ['filled', 'filled', 'over', 'over']);
  // --- Milestone 5: every engine event type that makes noise or marks a habit has a sound ---
  {
    const types = new Set();
    for (let li = 0; li < LEVEL_LIST.length; li++) {
      for (const sol of LEVEL_LIST[li].solutions) { let st = createState(1, li); for (const p of sol) st = place(st, p); for (const e of runToEnd(st).state.events) types.add(e.type); }
      let seed = 99 + li; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
      for (let k = 0; k < 150; k++) { let st = createState(k, li); for (let i = 0; i < 4; i++) { const lp = legalPlacements(st); if (!lp.length) break; st = place(st, lp[Math.floor(rnd() * lp.length)]); } for (const e of runToEnd(st).state.events) types.add(e.type); }
    }
    for (const t of ['lift', 'doorOpen', 'rattle', 'wedgeStop', 'creak', 'stringPull']) assert.ok(types.has(t), 'event seen: ' + t);
    for (const t of types) { assert.ok(eventSound[t], 'event ' + t + ' has a sound'); assert.equal(typeof sfx[eventSound[t]], 'function', 'sound ' + eventSound[t] + ' exists'); }
    assert.notEqual(eventSound.doorOpen, eventSound.creak, 'the grown-up opens a door quietly, not with the loud creak');
    for (const k of Object.keys(eventSound)) assert.ok(!['tick', 'tap', 'pop'].includes(eventSound[k]), 'menu cues are not event sounds: ' + k);
  }
  // --- the page itself (index.html), run against a stand-in browser: see dom-stub.mjs ---
  {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..');
    // the first house, played with the keyboard, on an older browser without roundRect and with storage blocked
    let b = await boot(root, { roundRect: false, storage: 'blocked' });
    b.enter(0); b.put('dot', 0, 1); b.go(); assert.notEqual(b.until('win'), null, 'house 1 is won'); assert.equal(b.game.solved[0], true);
    // damaged saves never stop the game
    for (const junk of ['{"intro":5,"habits":true}', '{"intro":"a","habits":"b"}', '[]', '{not json', 'null']) {
      b = await boot(root, { storage: new Map([['midnight-snack-seen', junk], ['midnight-snack-solved', junk]]) }); b.enter(0); b.frames(5); assert.equal(b.game.screen, 'build', 'damaged save: ' + junk);
    }
    // a seen save with arrays in it: the intro is remembered after a reload (an array was kept, then saved back empty,
    // so the intro played again on every visit)
    { const store = new Map([['midnight-snack-seen', '{"intro":[],"habits":[]}']]);
      b = await boot(root, { storage: store }); b.enter(0);
      assert.equal(JSON.parse(store.get('midnight-snack-seen')).intro.littlehouse, true, 'damaged seen save: the intro is saved as seen');
      b = await boot(root, { storage: store }); b.frames(2); b.tap('Enter'); b.tap('Enter'); b.tap('Enter');
      assert.equal(b.game.screen, 'build', 'damaged seen save: no intro after a reload'); }
    // two tabs of the game: a win saved by the other tab survives this tab's next save
    { const store = new Map();
      b = await boot(root, { storage: store }); b.frames(2);
      store.set('midnight-snack-solved', '{"v":4,"solved":{"cottage":true},"par":{"cottage":true},"volume":4}');
      store.set('midnight-snack-seen', '{"intro":{"cottage":true},"habits":{"door":true}}');
      b.win.fire('storage', { key: 'midnight-snack-solved' }); b.win.fire('storage', { key: 'midnight-snack-seen' });
      assert.equal(b.game.solved[1], true, 'the other tab\'s star shows here');
      b.enter(0); b.put('dot', 0, 1); b.go(); assert.notEqual(b.until('win'), null);
      const sv = JSON.parse(store.get('midnight-snack-solved')), se = JSON.parse(store.get('midnight-snack-seen'));
      assert.ok(sv.solved.cottage && sv.par.cottage && sv.solved.littlehouse, 'two tabs: both wins kept');
      assert.ok(se.intro.cottage && se.habits.door && se.intro.littlehouse, 'two tabs: both tabs\' seen intros kept'); }
    // a page that may not ask for gamepads still runs
    b = await boot(root, { padsThrow: true }); b.frames(5); b.tap('Enter'); assert.equal(b.game.screen, 'players');
    // the fullscreen slot shows only where fullscreen is allowed
    b = await boot(root, { fullscreen: false }); b.enter(0); assert.ok(!b.game.ui.trayList.includes('full')); b.toSlot('go');
    b = await boot(root); b.enter(0); assert.ok(b.game.ui.trayList.includes('full'));
    // take one piece back and put another down: the last run's explanation is gone (it was about the other machine)
    b.put('rampR', 2, 1); b.go(); assert.notEqual(b.until('build'), null); assert.equal(b.game.explain.reason, 'catAsleep');
    b.toSlot('undo'); b.tap('Enter'); b.put('dot', 0, 1); assert.equal(b.game.explain, null, 'no stale explanation');
    // a slow machine: every frame's time stamp is 400 ms older than the clock; the rewind after a failed run must still finish
    b = await boot(root); b.enter(0); b.put('rampR', 2, 1); b.go();
    { const real = performance.now; Object.defineProperty(globalThis, 'performance', { configurable: true, writable: true, value: { now: () => real() + 400 } }); }
    assert.notEqual(b.until('rewind'), null); assert.notEqual(b.until('build'), null, 'a late frame never freezes the rewind'); assert.ok(b.game.state);
    // a hidden tab: the sound stops, and a timed screen goes on from where it was
    b = await boot(root, { audio: 'running' }); b.enter(0); b.toSlot('help'); b.tap('Enter'); b.frames(10, 50); assert.equal(b.game.screen, 'intro');
    b.hide(true); assert.equal(b.sound.state, 'suspended'); b.wait(60000); b.hide(false); b.frames(5); assert.equal(b.sound.state, 'running'); assert.equal(b.game.screen, 'intro', 'the intro was not skipped');
    // sound not allowed yet (only a gamepad so far): later cues are dropped, not piled up
    b = await boot(root, { audio: 'suspended' }); const pick = (i) => { b.pads([b.pad([i])]); b.frames(4); b.pads([b.pad()]); b.frames(4); };
    b.frames(3); pick(0); b.frames(120); const q = b.sound.queued; for (let i = 0; i < 40; i++) pick(15); assert.equal(b.sound.queued, q);
    b.sound.allowed = true; b.tap('m'); b.tap('m'); await 0; pick(15); assert.ok(b.sound.queued > q, 'and it plays once allowed');
  }
  console.log('smoke test: PASS');
} catch (e) { console.error('smoke test: FAIL', e.message); process.exit(1); }
