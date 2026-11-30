# Milestone 5 - polish

Goal (DECISIONS.md 40 to 42): bring in the four shelved items and make everything ring as intended. No new rules, creatures, parts, houses, names or customisation; no Roku port. Still two directions plus one button everywhere. The engine (`src/engine.js`) is not changed.

## Shelved items brought in

1. **Back to the title from the picker.** A title card in the picker's top strip (a little picture of the title screen: the house on the hill with the cookie over it). Pressing it goes to the title, where the attract mode starts again after `CONFIG.attractMs` alone. Left/right order: players, houses 1 to 8, settings, title, and round again.
2. **The blue-star target while building.** A small panel at the top right of the build view (mirroring the noise meter at the top left): a blue star and one ring per par piece. Each piece placed fills the next ring blue; pieces beyond par show as red pips and the blue star turns into an empty slot. The same pips as the win screen; no words.
3. **The ending's skip button no longer hides the cat.** The skip button is smaller, sits in the strip under the house, and fades in only after the first moments of the ending; the ending's camera keeps the house above that strip.
4. **Picker cards at least Milestone 3 size inside the TV-safe margin.** The players, settings and title cards move into a top strip with the progress stars; the houses are shown three at a time in one row of big cards (pages of 3, 3 and 2; moving past the last card of a page turns the page). Page dots and arrows show where the other houses are.

## Bots can verify

1. `node test/solver.mjs all 2000000` gives results identical to Milestone 4 for all eight houses in every field of solver-results.json except `seconds`: arrangements, wins, failing counts, routes, minimum pieces and par (littlehouse 41 / 4 wins / 1 route; cottage 7,953 / 161 / 4; tallhouse 795,004 / 633 / 4; bighouse 2,000,000 capped / 1,948 / 7; crookedhouse 29,225 / 91 / 4; towerhouse 37,577 / 88 / 3; millhouse 22,211 / 257 / 4; moonhouse 2,000,000 capped / 2,596 / 5).
2. `node test/smoke.test.mjs` passes, with new tests for the changed helpers: the picker layout helper (every card on every page inside the safe rect, house cards at least 212x226 logical, no two cards overlapping, every house reachable by left/right, page turning), the par-pip helper (filled, empty and over-par pips), and every engine event type that makes a sound having a sound (the `lift` and the grown-up's quiet `doorOpen` included).
3. `node test/browser-check.mjs` (extended) passes keyboard-only at both 1920x1080 and 1280x720 with 0 console errors and 0 page errors, covering everything Milestone 4 covered plus:
   - picker -> title -> attract -> back to the title (the title card returns to the title; the attract mode starts again by itself; any input leaves it);
   - the par pips while building (one ring per par piece, filled as pieces go down, red beyond par, matching `winPar` on the win screen);
   - the ending with the cat visible: at every sampled moment of the ending, the cat's drawn rectangle does not overlap the skip button while the button is visible;
   - the picker card-size gate: on every page, every house card is at least 212x226 logical (Milestone 3 size), the players, settings and title cards are at least 120x80 logical, the star slots on the house cards are at least the Milestone 3 size (34x34 logical), and every card lies inside the safe rect;
   - the safe-margin check on every screen (title, players, picker pages 1 to 3, settings, intro, tour, build with par pips, run, beat, rewind, win, ending, attract).
4. Audio levels (`node test/audio-levels.mjs`): every sound is rendered offline (OfflineAudioContext in Playwright Chromium, 48 kHz, through the game's own master, reverb and volume chain) and its peak and RMS are reported, plus a loudness figure (the loudest 100 ms of the K-weighted signal, in LUFS-like dB).
   - Nothing clips: no sample peak above -1 dBFS at the loudest volume (5), for every sound and for the ambience.
   - Similar events sit at similar loudness: event sounds are grouped by the engine's noise value (quiet: 0; noisy: 1; loud: 2 and 3); every sound is within 4 dB of its group's median, and the group medians rise by at least 3 dB from quiet to noisy to loud (the meter only stirs on noisy events, so they should sound louder). The menu cues (tick, tap, pop) are within 4 dB of each other.
   - The volume setting scales everything: at volumes 1 to 5 every sound's peak is v/4 of its volume-4 peak (within 2%), and volume 0 is silent.
5. Consistency gallery (`node test/gallery.mjs`): a screenshot of every habit bubble (cat, catMouse, tip, dog, door, wedge, lift, baby, meter), every `explain()` reason that a house can produce (on its failure beat), every screen, and each picker page, written to shots/gallery/ and looked at.
6. Screenshots in shots/ retaken and looked at, with the new `picker-title-return.png`, `par-pips.png` and `ending-cat.png`.
7. At most 2 fix rounds per failing gate; a gate that still fails is reported with numbers, never weakened.

## Only Michael (and the kids) can judge by playing

1. Whether the picker reads better with three big houses per page than with all eight small, and whether turning the page by moving past the last card is understood.
2. Whether the title card (a little picture of the title screen) is understood as "back to the start", and whether the attract mode is welcome when the game sits on the title between games.
3. Whether the par pips during building motivate the blue star without making the family feel scolded for using more pieces.
4. Whether the ending now feels complete with the cat in view, and whether the later skip button is found when wanted.
5. Whether sounds feel right on the real TV speakers: loud events louder than quiet ones, nothing harsh, and the volume steps even.
6. Whether timings feel even: the intro, the tour, habit bubbles, the failure beat, the win and the ending.
7. Whether held buttons and the gamepad's held direction feel right (a held direction now repeats at a steady pace on keyboard and gamepad alike).
