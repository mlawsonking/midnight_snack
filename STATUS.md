# STATUS (Milestone 5: polish)

Spec: MILESTONE-5.md (written first). Scope: DECISIONS.md 40 to 42. The engine is unchanged.

## QA pass 1 (branch qa/hostile-pass-1)
Checked in plain node only (`node test/smoke.test.mjs`, which now also plays the real page against `test/dom-stub.mjs`); the Playwright checks and a real browser have not been run on this branch.
- Fixed: a frozen game on a damaged save, on a refused gamepad request and on browsers without `roundRect` (older TV sets); a stale failure explanation after swapping a piece; the fullscreen slot where fullscreen is not allowed (the hub); wind noise and skipped timed screens in a hidden tab; queued sounds on a gamepad-only start.
- Known, not fixed: a cookie rolling between two ramps for ever runs to the tick limit, 100 s (34 s with the button held), and a run cannot be stopped early.

## Done
- Back to the title: a title card in the picker's top strip (a little picture of the title screen). Order: players, houses 1 to 8, settings, title, round again. The title's attract mode starts again after 25 s alone.
- Picker redesign: the players, settings and title cards and the progress stars (8 gold over 8 blue) in a top strip; the houses three per page (pages of 3, 3, 2) as 240x296 logical cards (Milestone 3: 212x226) with page dots and arrows; moving onto a house on another page turns the page (short slide). The failed M4 card-size gate now passes.
- Par pips while building (top right, mirroring the noise meter): a blue star and one ring per par piece; placed pieces fill rings blue, pieces beyond par are red and the star becomes an outline; the pending piece's pip blinks. Same pips as the win screen (`parPips()`).
- Ending: one small go/skip button (72x70) in the strip under the house for the intro, tour, win, ending and attract; those screens keep a fitted house above the strip; the button steps aside while a creature is under it. In the ending it fades in at 1.2 s, when the button starts to skip (same as the win screen).
- Consistency pass (shots/gallery/: 9 habit bubbles, 14 failure beats and the build view after each, 4 picker views, all looked at). Fixed: the toy-mouse habit was never shown (the catMouse bubble alternated per cycle but every tour stop and beat showed one cycle, always the red dot); now the mouse comes first and its tour stop lasts two cycles. Failure beats play their bubble once and hold the last frame (they restarted and were cut off). `goingRound` had no bubble (only a ring); it now has one (two ramps, the cookie rolling back and forth, looping arrows). Bubbles at the ends of a zoomed house were cut off by the screen edge; they are kept inside the safe area and are now in the safe-margin check. The crescent moon peeked out behind the picker strip and the par pips; it now shows only on the title, players and settings screens.
- Sound: the basket lift had no sound (now a pulley squeak); the grown-up's quiet door played the loud creak (now a soft latch); the cat's knock and the dog's pick-up shared the menu tap (now their own sounds). Per-sound level trims from the offline measurement (the loud door creak had been quieter than a quiet plop).
- Input: a held direction repeats after 450 ms, then every 170 ms, on keyboard and gamepad alike (before: OS key repeat on the keyboard, none on the gamepad). Losing focus releases a held button (a lost key-up left it stuck, so the next press was ignored).
- Tests:
  - Solver (`node test/solver.mjs all 2000000`, exit 0, 3 min 38 s): solver-results.json identical to Milestone 4 in every field except `seconds`, for all eight houses (littlehouse 41 / 4 wins / 1 route; cottage 7,953 / 161 / 4; tallhouse 795,004 / 633 / 4; bighouse 2,000,000 capped / 1,948 / 7; crookedhouse 29,225 / 91 / 4; towerhouse 37,577 / 88 / 3; millhouse 22,211 / 257 / 4; moonhouse 2,000,000 capped / 2,596 / 5; par 1,2,3,3,3,3,3,4).
  - Smoke (`node test/smoke.test.mjs`): PASS. New: picker layout (3 pages, every card inside the safe rect even when grown, house cards >= 212x226, strip cards >= 120x80, no overlaps, right visits every card once, pages follow the selection); `parPips` cases; every engine event type seen in the listed solutions and 1,200 random setups has a sound that exists, `doorOpen` is not the creak, menu cues are not event sounds.
  - Browser (`node test/browser-check.mjs`, keyboard only, 1920x1080 and 1280x720): 292/292 steps, 0 console errors, 0 page errors. New: the card-size gate on all 3 pages at both sizes (house cards min 240x296, star slots 42x42, strip cards 196x88 / 136x88 / 136x88); par pips (2 of 3 filled; 4 pieces = 3 filled + 1 over, matching `winPar` 4 used / par 3 / no star); the ending sampled ~39 times over 12 s: the skip button never overlaps the cat, never shows before 1.2 s, and the cat is in view after the pull-back; picker -> title card -> title -> attract by itself -> any input -> title; left from the players card wraps to the title card; held right moves 4 cards in 1 s on keyboard and on gamepad; a held button opens a house once without skipping its intro; a blur releases a stuck button. The safe-margin check passes on title, players, picker (pages 1 to 3), intro, tour, build (with par pips), run, beat, rewind, win, ending, settings and attract at both sizes.
  - Audio (`node test/audio-levels.mjs`): PASS; table below. No peak above -15.1 dBFS at volume 5 (gate -1). Group medians (K-weighted loudest 100 ms, volume 4): quiet -38.0, noisy -32.2, loud -26.4 (gate: +3 dB steps), menu -37.1; every sound within 0.8 dB of its group median (gate 4). Volume 1, 2, 3, 5 peaks are exactly v/4 of volume 4 (0.00% error); volume 0 silent.
  - Gallery (`node test/gallery.mjs`): 42 screenshots, 0 errors.
  - Fix rounds: browser check, one round (the ending's cat passed under the skip button at about 4.7 s while the camera pulled back; the button now steps aside while a creature is under it). Audio, one round (before the trims: spreads up to 12.4 dB inside a group, noisy only 2.3 dB above quiet). No gate weakened.

| sound | group | peak@5 dBFS | peak@4 dBFS | RMS@4 dBFS | loud@4 |
|---|---|---|---|---|---|
| step | quiet | -21.3 | -23.3 | -47.7 | -38.4 |
| latch | quiet | -25.9 | -27.9 | -50.8 | -38.2 |
| soft | quiet | -24.3 | -26.3 | -50.6 | -38.1 |
| woof | quiet | -26.6 | -28.5 | -50.1 | -38.0 |
| pickup | quiet | -22.4 | -24.4 | -50.3 | -38.0 |
| hush | quiet | -31.1 | -33.0 | -51.0 | -37.8 |
| meow | quiet | -27.1 | -29.1 | -48.8 | -37.5 |
| plop | quiet | -25.3 | -27.3 | -48.2 | -37.5 |
| rattle | noisy | -20.2 | -22.2 | -43.6 | -32.8 |
| pull | noisy | -17.7 | -19.6 | -44.7 | -32.5 |
| knock | noisy | -15.9 | -17.9 | -44.0 | -32.5 |
| lift | noisy | -21.5 | -23.4 | -43.8 | -32.2 |
| squeak | noisy | -21.5 | -23.4 | -46.7 | -32.0 |
| tumble | noisy | -19.7 | -21.6 | -39.3 | -31.9 |
| clink | noisy | -27.4 | -29.3 | -45.2 | -31.7 |
| creak | loud | -16.8 | -18.8 | -38.5 | -26.7 |
| yowl | loud | -17.8 | -19.7 | -40.5 | -26.4 |
| cry | loud | -15.6 | -17.5 | -36.5 | -26.4 |
| thud | loud | -15.1 | -17.0 | -36.1 | -25.8 |
| tick | menu | -18.5 | -20.4 | -49.8 | -37.7 |
| tap | menu | -21.4 | -23.4 | -49.4 | -37.1 |
| pop | menu | -22.1 | -24.0 | -47.0 | -34.8 |
| snore | other | -38.0 | -40.0 | -57.2 | -48.0 |
| rewind | other | -28.0 | -29.9 | -45.7 | -32.9 |
| gasp | other | -17.9 | -19.9 | -41.0 | -28.1 |
| win | other | -17.2 | -19.1 | -34.6 | -25.8 |
| ambience (10 s) | bed | -28.4 | | | |

- Screenshots retaken and looked at (shots/): title, attract, intro, bubble, house1-teach, explain-stuck, fail-beat, hint, house3-build, house4-run, house5-build, house6-run, house7-build, house8-run, lift-bubble, wedge-bubble, win, par-win, picker, picker8, picker-720, settings, ending, and new picker-title-return, par-pips, ending-cat; plus shots/gallery/ (42).

## Skipped
- No Roku port, new creatures, parts, houses, names or customisation (out of scope). No engine change.
- `jarNotTipped` has no screenshot: it needs a house without a cat and every house has one, so it cannot happen.
- The strip cards (players 196x88, settings and title 136x88) are shorter than the Milestone 3 players card (120x190); the gate as M4 failed it (house cards and star slots) is met, and the strip cards are gated at 120x80.
- Git and publishing.

## Unverified
- Sofa readability of the paged picker, the title card's meaning, and whether turning a page by moving past the last card is understood.
- Real speakers: levels are measured on rendered audio (K-weighted), nobody listened. Overlapping sounds in a run were not measured (single sounds peak at -15 dBFS or lower).
- Real TV overscan, a real gamepad's held d-pad, and real focus loss on the living-room PC.

# Milestone 4 status (unchanged history)

Spec: MILESTONE-4.md (written first). Scope: DECISIONS.md 31 to 33.

## Done
- New part, the basket lift (`basket`, pure engine, plain data, added last to `PART_TYPES`): goes on a floor with a floor above, never under a stair head or the jar; the first item rolling in rises one floor (`lift`, noise 1) and rolls on with power 2; once only. Route tag ` lift`; `explain()` reason `liftTaken` (a ball or mouse rode it first) with the `lift` bubble; tour stop and ghost reaction. Only houses with a basket carry the new `lifted` list in their state, so the older houses' state shape is unchanged.
- House 7, the mill house (`millhouse`, 10x2, budget 4, par 3): introduces the basket. House 8, the moon house (`moonhouse`, 12x2, budget 5, par 4, the highest): lure choice, string, basket, dog up the stairs, a ball that makes the dog creak the door first, a mouse in the crib that brings the grown-up down; a wedge on the kitchen door is the trap.
- Wordless ending after house 8 (about 13 s; starts by itself 3.2 s after the win screen or on the button; the button skips it after a 0.6 s guard): kids share the cookie, lights go out room by room, a sleepy moon rises.
- Settings card on the picker: quieter / louder (0 to 5 bars, scales the master gain, saved), reset progress behind a 1-second hold with a red ring (clears stars, blue stars, seen intros; keeps volume), back.
- Attract mode: 25 s alone on the title starts a silent demo (a known solution placed piece by piece, then run, cycling houses); any input returns to the title and starts nothing.
- TV-safe layout: HUD and the built house inside 48..912 x 27..513 (logical 960x540). The renderer reports HUD rectangles (`window.__game.hud`, text boxes captured automatically). Canvas backing store follows the window size.
- Picker: progress strip (8 gold + 8 blue star slots), players and settings cards in a left column, 8 houses in two rows of four.
- Save `{v: 4, solved, par, volume}`; v3, v2 and array saves migrate without losing stars.
- Tests:
  - Solver (`node test/solver.mjs all 2000000`, exit 0, about 4 min): the six existing houses give results identical to Milestone 3 in every field of solver-results.json (littlehouse 41 / 4 wins / 1 route; cottage 7,953 / 161 / 4; tallhouse 795,004 / 633 / 4; bighouse 2,000,000 capped / 1,948 / 7; crookedhouse 29,225 / 91 / 4; towerhouse 37,577 / 88 / 3). Mill house: 22,211 (all) / 257 wins / 4 routes, min 3 = par 3; failing woke 6,455, stuck 13,974, timeout 1,525. Moon house: 2,000,000 (capped, complete up to 6 of 9 pieces) / 2,596 wins / 5 routes, min 4 = par 4; failing woke 641,471, stuck 1,131,230, timeout 224,703. Deterministic in all eight.
  - Smoke (`node test/smoke.test.mjs`): PASS. Adds basket placement rules, lift event and noise, once-only, ball interference with `liftTaken`, the house 7 dog route, house 8 wedge trap and grown-up route, listed solutions win (100 identical hashes), routes (lift, dog, string, creature door, mouse), par solutions, empty houses fail, hints, tour, reactions, random-setup determinism, and exhaustive "no win below par" for houses 7 and 8.
  - Browser (`node test/browser-check.mjs`, keyboard only): 248/248 steps, 0 console errors, 0 page errors. The whole loop runs at 1920x1080 and again at 1280x720 (all 8 houses, house 7 with the basket in par, house 8 in par, the ending auto-starts, ignores an early press and is skipped, picker with 8 gold / 7 blue, help replay, settings volume and saved volume, reset tap does nothing / hold resets, attract starts and left or the button leaves it, v3 save migrates to v4); the safe-margin check passes on title, players, picker, intro, tour, build, run, beat, rewind, win, ending, settings and attract at both sizes. Then (1920) the earlier stuck-explain, hint, array/v2 migration and gamepad flows.
  - Fix rounds: one, on the browser check only: at 1280x720 the test sped the presentation up and missed the 1.3 s tour bubble for the wedge and the lift; the bubble check now runs at normal speed in both passes (same check, not weakened).
- Screenshots looked at: house7-build, house8-run, ending, settings, picker8, picker-720 (plus lift-bubble, attract and the retaken earlier set). Fixed after looking: two moons in the ending sky (the crescent is hidden there); the lift bubble's basket and ball were too small and the pulley was clipped.

## Skipped
- No Roku port (out of scope). No other new parts or creatures; house 8 adds no new rule.
- The wedge is not part of any house 8 win up to 6 pieces; it is a trap there.
- No way back from the picker to the title (the attract mode starts from the title at load). Reset does not ask twice beyond the hold.
- Git and publishing.

## Unverified
- Whether the basket bubble teaches "whatever rolls in first goes up" without words, and whether house 8 feels hard-but-fair (2,596 wins in 2,000,000 arrangements; par 4).
- MILESTONE-4 item 10 is NOT MET as written: house cards are 168x196 logical (Milestone 3: 212x226), about 20% smaller, to fit 10 cards inside the safe margin; star slots kept their size. Whether they read from the sofa is for Michael.
- Real TV overscan and sofa readability at 720p and 1080p (only screenshots and the logical safe-rect check).
- The ending's length and warmth; the attract mode's appeal; volume steps on real speakers (headless, nobody listened).

# Milestone 3 status (unchanged history)

Spec: MILESTONE-3.md. Scope: DECISIONS.md 20 to 23.

## Done
- MILESTONE-3.md written first: the wedge rule, 12 bot-verifiable items, 5 for Michael and the kids.
- Door wedge (new part `wedge`, pure engine, plain data). Goes beside any door (open or closed). Anything rolling into its cell stops softly (`wedgeStop`, noise 0). A wedged closed door stays shut: the dog and the grown-up rattle it once (`rattle`, noise 1) and wait; a string tied to it rattles instead of opening it. Route tags gain ` wedge`. Habit bubble `wedge` (left: a ball stops softly at a wedge; right: the dog pushes a wedged door, which only shakes), a tour stop over the door nearest the jar, and a ghost reaction for every wedge spot. Sounds: a soft stop and a rattle.
- House 5, the crooked house (`crookedhouse`, 10x2, budget 5, par 3): the jar leans towards the dog and the shut nursery door; without the wedge the cookie thuds there and the baby cries. Every win uses the wedge; lures: red dot or toy mouse; doors: creak or string. Interference: a wedge on the kids' door locks the grown-up and the dog out.
- House 6, the tower house (`towerhouse`, 12x2, budget 5, par 3): the kids sleep upstairs (the dog carries the cookie up); a string opens the shut kitchen door; a wedge by the open nursery door holds a fast cookie; the mouse is a second item. Interference: a wedge on the kitchen door beats the string; a wedge stops the mouse before the jar.
- Par: `par` in every level's data (1, 2, 3, 3, 3, 3), equal to the solver minimum (checked by the solver and, for houses 1, 2, 5 and 6, exhaustively below par in the smoke test). Second (blue) star on the picker (empty slot plus par dots until earned) and on the win screen (pips for pieces used: blue up to par, red beyond). Save is `{v: 3, solved, par}`; v2 saves and 3-entry arrays load (no par stars until earned).
- Picker: players card plus six houses in two rows of three.
- `explain()` adds `doorWedged` (dog or string blocked by a wedged door), `wedgeStopped` (the wedge stopped the cookie where nobody fetches it, or the ball/mouse meant for the jar) and `wedgeRattle` (a rattle tipped the meter), all with the `wedge` bubble. `levelList()` entries gain `par`; `PART_TYPES` gains `wedge`; no other API change.
- Tests:
  - Smoke (`node test/smoke.test.mjs`): PASS. Adds wedge placement spots, soft stop with zero noise, wedged door never opened (dog rattles once and waits; string rattles), interference in both houses, the three new explain reasons, listed solutions win in houses 5 and 6 (100 identical hashes each), at least 2 route tags and a wedge route per new house, empty houses fail, hints legal, par values and no win below par, wedge tour/reaction, older tours unchanged, 60 random wedge setups deterministic.
  - Solver (`node test/solver.mjs all 2000000`, exit 0): littlehouse 41 (all) / 4 wins; cottage 7,953 (all) / 161; tall house 795,004 (all) / 633; big house 2,000,000 (CAPPED, complete up to 4 of 6 pieces) / 1,948 (all identical to before); crooked house 29,225 (all) / 91 wins, 4 routes, failing woke 9,244, stuck 18,919, timeout 971; tower house 37,577 (all) / 88 wins, 3 routes, failing woke 2,704, stuck 34,785. Deterministic in all six; par matches the minimum in all six.
  - Browser (`node test/browser-check.mjs`, keyboard only, 1920x1080 DSF 1): 59/59 steps, 0 console errors, 0 page errors. New: six houses on the picker, par stars for houses won in par, house 5 tour reaches the wedge bubble, wedge ghost bubble, house 5 won with the wedge in 3 pieces (par star, `winPar {n:3, used:3, got:true}`), v3 save string, house 6 won in par, v2-save migration. All earlier flows still pass.
- Screenshots looked at: picker.png, wedge-bubble.png, house5-build.png, par-win.png, house6-run.png (plus the earlier set, retaken). Fixed after looking: the rattle in the wedge bubble was drawn as a ring burst that looked like a wheel (now short shake marks); the wedge piece was small in the house (enlarged); the par pips on the win screen touched (spaced out).

## Skipped
- No other new parts, creatures or teaching changes; no names or customisation UI.
- House 5 has no route without the wedge (by design: it introduces the wedge); house 6's par route does not need the wedge.
- Par is not shown during building (only on the picker and the win screen).
- Git and publishing.

## Unverified
- Whether the wedge bubble alone teaches "holds the door still, stops things softly" to a 4 to 7 year old.
- Difficulty feel of houses 5 and 6 after the big house, and whether the blue star motivates replay.
- Six-card picker and the wedge's size read from a sofa (checked only on 1920x1080 screenshots).
- The rattle and soft-stop sounds (headless only; nobody listened).

# Teaching pass status (unchanged history)

### Done
- Teaching house (`littlehouse`, house 1 of 4, budget 4, tray: one ramp and one red dot, no baby). The dot by the jar alone wins: the cat chases it and tips the jar, the cookie rolls to rest beside the dog, the dog carries it through two open doors to the kids' bed. The other 11 single placements all stick (solver: 41 arrangements, 4 wins, all needing the dot by the jar). The cottage, tall house and big house are now houses 2 to 4; their rules and outcomes are untouched.
- Engine additions (pure, plain data): `explain(state)`, `tourStops(state)`, `reaction(state, placement)`, `LEVEL_0`. `explain` walks the chain in order (jar tipped? cookie stopped at a closed door? dog fetched something else? cookie lying where nobody fetches?) and, for woke runs, names the avoidable loud link (a creaked door first, else what made the baby cry, else the noise that tipped the meter).
- Goal intro (about 5.6 s, wordless): spotlight on the kids sitting up with a cookie thought bubble, then the cookie glowing in its jar, then a dotted arrow from jar to bed (down the stairs where needed) with a cookie travelling it. The button skips.
- Habit bubbles (thought clouds with tiny looping animations): cat chases the red dot and tips the jar; cat chases the toy mouse; a rolling ball tips the jar; the dog carries a cookie from beside its bed to the kids' bed; doors (dog noses one: big red bang / string: soft and quiet); a bang makes the baby cry; noises stir the sleeping faces one by one until the grown-up opens its eyes.
- How bubbles are reached with left/right + one button (design choice): (1) a "meet the house" tour right after the intro, the camera visiting each creature for one bubble cycle (2.6 s), progress dots at the bottom; on later houses only habits not yet toured are shown, so the tour stays short (teaching house: cat, dog, meter; cottage adds tip, door, baby); (2) the placement ghost: when a creature would react to the piece where the ghost sits, its bubble pops up over that creature, so the lesson arrives exactly when the player is deciding; (3) a thought-bubble slot in the tray replays the intro and every habit. Reason: no menus or extra buttons, the tour is passive (kids just watch), and the ghost bubble ties each habit to a concrete placement.
- Failure explained: the bare "?" beat is gone. Stuck/timeout runs dim the house, spotlight the missing link (for the playtest case, a lone ramp in the cottage: the jar, with the sleeping cat and its red-dot bubble) and ring it. Woke runs keep the grown-up in the doorway, ring the loud link with its bubble (usually the door bubble) and ring the sleeping-faces meter. The explanation stays in the build view until the next piece is placed. The beat holds 3.6 s (CONFIG.explainMs).
- Hint glow after 1 failed run (CONFIG.hintAfterFails = 1); the ghost starts on the hint after 2.
- Picker shows 4 houses. Saves are stored by house id (`{v:2, solved:{...}}`); old 3-entry arrays are migrated (cottage, tall, big keep their stars). Seen intros/habits are stored under `midnight-snack-seen`.
- Tests:
  - Smoke (`node test/smoke.test.mjs`): PASS. Adds: 4 houses in order, default level still the cottage; teaching house dot-alone wins and all 11 other singles fail; `explain()` cases (catAsleep for the lone cottage ramp, catMissedJar, cookieStopped, closedDoor, noiseWokeBaby with the creak, loudDoor in the big house, timeout, win); `tourStops` and `reaction` cases.
  - Solver (`node test/solver.mjs all 2000000`): house 1 littlehouse 41 (all), 4 wins, 37 stuck; house 2 cottage 7,953 (all), 161 wins; house 3 tall house 795,004 (all), 633 wins; house 4 big house 2,000,000 (capped, complete to 4 pieces), 1,948 wins. All deterministic. Unchanged counts for the three M2 houses.
  - Browser (`node test/browser-check.mjs`, keyboard only, 1920x1080 DSF 1): 42/42 steps, 0 console errors, 0 page errors. Covers: intro shows and the button skips, the tour plays the cat bubble, the dot ghost shows the cat bubble, the teaching house is won with the dot alone, the cottage tour skips habits already seen, all 4 houses won, ids stored, the help slot replays, a stuck run shows the cat explanation, hint after one stuck run and after one woke run, old-save migration, gamepad.
- Screenshots (all looked at): intro.png, bubble.png, house1-teach.png, explain-stuck.png, plus title, picker, house3-build (was house2-build), house4-run (was house3-run), fail-beat, hint, win. Fixed after looking: the cat bubble was cramped (cat on top of the jar) and too small; figures enlarged and spaced, bubble lifted off the creature. The woke explanation first pointed at a tumble ("meter") instead of the creaked door; the rule now prefers the avoidable loud link. The quiet half of the door bubble drew a burst like the loud half; it is now one faint ring.

### Skipped
- No new parts, no art overhaul, no voice or text.
- Teaching house has one route tag by design (the M2 "two routes" rule covers houses 2 to 4).
- The tour does not pause per stop for a button press (one press skips the rest, to keep the controls to one meaning).
- Git and publishing.

### Unverified
- Learnability itself: whether an adult cold, or a 4-year-old with help, understands the intro, the bubbles and the failure explanation can only be judged by people playing.
- Whether 5.6 s intro + 2.6 s per habit feels too long or too short on a TV.
- Bubble legibility from the sofa (checked only on 1920x1080 screenshots).
- The explanation for less common failures (dog fetched the wrong thing, timeouts) has smoke coverage but no screenshot.

# Milestone 2 status (unchanged history)


## Done
- MILESTONE-2.md: acceptance criteria split into what bots can verify and what only Michael and the kids can judge.
- Engine (`src/engine.js`, no DOM, integer ticks, plain data): three houses (`LEVEL_LIST`, `levelList()`, `createState(seed, level, {players})` by index, id or object), multi-floor building, stairs (items tumble down, the dog and the grown-up walk them), the toy mouse (the cat chases the nearer lure, catches the mouse, a rolling mouse tips the jar), `hint()`, `routeOf()`, and a fast in-place `runToEnd`. M1 API unchanged; cottage outcomes are identical to M1 (161 wins of 7953 in both).
- Houses:
  - House 1, cottage: 2 pieces minimum, 4 routes, budget 6.
  - House 2, tall house: jar upstairs, every win uses the stairs, 3 pieces minimum, 4 routes, budget 7.
  - House 3, big house: budget 4, two staircases, 3 pieces minimum, 7 route tags in 3 families: left stairs with the dog carrying, right stairs rolling, and the mouse or ball tipping the jar. Interference: the dog fetches a ball instead of the cookie, a nearer mouse pulls the cat off the dot, and the red dot alone is too loud.
- Solver (`node test/solver.mjs all 2000000`):
  - House 1: 7,953 arrangements (all), 161 wins, 7,792 failing.
  - House 2: 795,004 (all), 633 wins, 794,371 failing.
  - House 3: 2,000,000 (capped; complete up to 4 of 6 pieces), 1,948 wins, 1,998,052 failing.
  - Deterministic in every house. Results are in test/solver-results.json.
- Smoke tests (`node test/smoke.test.mjs`): PASS. Covers the M1 checks, plus: every listed solution wins, 100 identical runs each, distinct routes per house, empty houses fail, hints are legal, stairs, the mouse versus the dot, the dog fetching the wrong thing, and player count.
- Game (`index.html`): title, then players (1 to 4 tokens), then a picture-only picker with stars (session plus localStorage in try/catch), then build, run, fail beat, rewind, and a win celebration. Hold-to-confirm for go and home. Take-back. Hint glow after two failed runs. Fullscreen slot (and F). Mute slot (and M).
- Look and sound: drawn in code at 1920x1080. Gentle camera, squash and stretch, anticipation, a tumble down the stairs, noise ripples, sleeping faces that stir, and the woken grown-up with a candle. Reverb-warmed synthesized cues, plus a night ambience (wind, crickets, a music-box lullaby).
- Playwright Chromium (`node test/browser-check.mjs`, keyboard only, local server, 1920x1080, DSF 1): 29/29 steps.
  - Picked 3 players and won house 1.
  - House 2: failed once (woke), took the ball back, and won on the retry.
  - Won house 3. All three were stored as solved.
  - The hint appeared after two cottage fails, and the gamepad path works.
  - 0 console errors, 0 page errors. The server stopped.
- Screenshots in shots/ (title, picker, house2-build, house3-run, fail-beat, win, plus hint), all inspected. Fixed after the first look: the title button, the picker layout, the fail-beat framing and doorway pose, and the win button and cookie.

## Skipped
- More than one new part (only the toy mouse was added), more houses, names or customisation UI.
- A parent route in house 3 (the budget of 4 rules out a crying baby; the three families come from stairs and tippers instead).
- An exhaustive search of house 3 beyond 2,000,000 arrangements (it is capped; complete up to 4 pieces).
- Git and publishing.

## Unverified
- Real TV readability from the sofa, real gamepad and Roku remote feel, and children's understanding (Michael-only criteria).
- Whether the audio sounds pleasant. It was only run headless; nobody has listened.
- Fullscreen on a real browser, since headless Chromium does not change size. The toggle path runs without errors.
- Hold time (1 s), run speed (420 ms per tick) and beat length (2.4 s) are still guesses.
- Roku/BrightScript portability beyond keeping plain data and avoiding host APIs.
