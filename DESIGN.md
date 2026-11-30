# Midnight Snack - Design

## Pitch (as Michael gave it)

Midnight Snack (the family game; plays on a TV). A cooperative contraption builder where the parts are the sleeping household. Goal: get the cookie from the jar in the kitchen to the kids' bedroom without waking anyone. A turn: pass the remote, each player places one thing; when the family agrees it is ready, press go and watch the whole chain run. The parts are creatures with habits: the cat always chases the red dot, the dog always fetches, the baby cries if startled and then a parent walks to the nursery and opens a door on the way. You build chain reactions out of behaviour as well as ramps and string. Kids get it instantly: no reading, aiming or timing. Everyone is on one team; the payoff is watched together and failures are funnier than wins. Depth: later houses have several valid routes, a noise budget, and parts that interfere. Controls: two directions and one button, turn-based, so it fits a single TV remote; it runs first in a browser on his living-room PC with a gamepad, and a port to a Roku device is a hoped-for second step, so keep the rules engine separate from rendering. Known risk: predictable creature behaviour inside a physics simulation must be exactly repeatable; if the cat does something different on the same setup the game feels broken. Tone: storybook, warm, laugh-along. The players are young children (roughly four to seven).

## Core loop

Players take turns holding the remote. On your turn you move a cursor around a cutaway house and place one thing (a ramp, a length of string, a red-dot lamp, a toy mouse, a door wedge, etc.). When the family agrees it is ready, someone presses go. Phase changes from build to run and the whole chain plays out by itself, tick by tick: the cookie starts in the kitchen jar, creatures react to triggers according to their fixed habits, and the cookie is passed along. If it reaches the kids' bedroom without the noise level exceeding the budget, the family wins; otherwise someone wakes up, the funny failure plays, and the family rewinds to build and tries again.

## Control scheme

Two directions (previous/next) plus one button, everywhere. Title: button starts. Players: left/right picks 1 to 4 tokens, button confirms. House picker: left/right over the players card, the house pictures (eight since Milestone 4; three per page since Milestone 5), the settings card and the title card, button opens. Settings: left/right over quieter, louder, reset (hold) and back. Build: a tray of slots (the parts this house has, take back, go, home, sound, fullscreen); button on a part shows a ghost that left/right moves over the legal spots (plus an X spot to back out), button places it. Go and home need a 1-second hold (a ring fills). Run: holding the button speeds it up. Keyboard: Left/Right + Enter/Space (M mutes, F toggles fullscreen as conveniences). Gamepad: d-pad/stick left-right + A. A Roku remote (left/right/OK) is enough.

## Win and loss

- Win: the cookie reaches the kids' bedroom cell while the noise total is within budget.
- Loss: noise exceeds the budget (someone wakes), the cookie is stuck/lost, or the run ends (tick limit) with no progress. Losing is a gentle comic outcome, not a game-over.

## Systems needed

1. House grid and parts: rooms as a small integer grid, placeable parts with a limited inventory per level.
2. Creatures and habits: each creature has a deterministic rule set (trigger -> action), e.g. cat chases dot, dog fetches, baby cries when noise nearby exceeds a threshold, then a parent walks a fixed path and opens a door.
3. Tick simulation: a fixed-step, integer, discrete step function; same state in gives same state out. Events are resolved in a fixed order.
4. Noise budget: every action emits noise at cells; noise totals decide waking. Later levels add interfering parts.
5. (Later) Level/house data and turn/player management.

## Simulation decision (for Michael)

Recommendation: a discrete, tick-based grid simulation with integer state, not floating-point physics. Repeatability then holds by construction (no float drift, no frame-rate dependence), and the engine ports cleanly to BrightScript. Cost: ramps and rolling become stepped movement rather than smooth physics; presentation can interpolate visually without affecting rules. This is flagged as a decision for Michael.

## Milestone 2 changes

- Three houses: the cottage (ground floor only), the tall house (jar upstairs; build on both floors; the cookie comes down the stairs), the big house (two staircases, budget 4, toy mouse, three route families). Picked from a picture-only picker; solved houses get a star, kept in localStorage.
- Stairs rule: an item rolling into a stair head tumbles down one floor (noise 1) and keeps rolling with power 2. The dog and the grown-up walk to the nearest stairs when their target is on another floor; the cat stays on its floor.
- Toy mouse (a part that becomes an item): the cat chases the nearer of the red dot and the mouse (tie: the mouse), catches it with a squeak and plays. A rolling mouse or ball tips the jar. The dog fetches whichever item rests nearest its bed first, so it can fetch the wrong thing.
- The jar spills in a fixed direction per house (the jar leans), drawn so it can be seen.
- Hint: after two failed runs in a house, a soft glow marks one piece of the known solution closest to what is built (`hint()` in the engine).
- Presentation: 1920x1080 canvas, a gentle camera (fits the house while building, leans in on the action while running), squash and stretch with anticipation, noise ripples, the budget shown as sleeping faces that stir, the woken grown-up in the doorway with a candle.

## Milestone 3 changes

- One new part, the door wedge (pitched for this game). Habit: it holds its door just as it is. It goes beside any door; anything rolling into its cell stops there softly (no noise, where a wall or closed door would thud); a wedged closed door cannot be opened by the dog, the grown-up or a string (they rattle it once, noise 1, and wait). Choices: a quiet stop beside the dog, or before an open nursery door and the crib. Interference: it locks the dog or the grown-up out, beats a string, or stops a ball or mouse meant for the jar. It has its own habit bubble (a ball stops at a wedge; a wedged door only shakes for the dog), a tour stop and a ghost reaction.
- Two new houses after the big house. House 5, the crooked house (budget 5): the jar leans away from the kids' room towards the dog and the shut nursery door; every win uses the wedge (it is the house that introduces it), lured by the red dot or the toy mouse, with a creak or a string. House 6, the tower house (budget 5): the kids sleep upstairs so the dog carries the cookie up the stairs; a string opens the shut kitchen door; the wedge is optional (it holds a fast cookie by the open nursery door).
- Par: each house stores the solver's minimum pieces (`par`: 1, 2, 3, 3, 3, 3). Solving in par or fewer earns a second, blue star, shown on the picker (with par dots) and on the win screen (pips for the pieces used: blue up to par, red beyond). Saves become `{v: 3, solved, par}`; v2 and array saves still load.
- The picker shows the players card plus six houses in two rows of three.
- `explain()` gains `doorWedged`, `wedgeStopped` and `wedgeRattle` (all with the wedge bubble). The four older houses are untouched: identical solver results.

## Milestone 4 changes

- One new part, the basket lift (pitched for this game): a laundry basket hung on a rope through a hole in the ceiling. Habit: whatever rolls into it first is hoisted up one floor and rolls on in the same direction (the mirror of the stairs), with a pulley squeak (`lift`, noise 1). It goes up once; whatever comes second rolls through the empty cell. It goes on any floor that has a floor above, never under a stair head or the jar. Choices: the cookie can reach an upstairs kids' room without the dog; interference: a ball or the toy mouse that reaches the basket first takes it up and the cookie is left behind (`explain()` reason `liftTaken`, bubble `lift`). Habit bubble `lift` (a ball rolls in, the basket rises through the ceiling, the ball rolls out upstairs), a tour stop over the basket of the first listed solution, a ghost reaction for every basket spot.
- Two last houses. House 7, the mill house (budget 4, par 3), introduces the basket: the jar leans towards the shut nursery door, so a ramp must turn the cookie back first; then either the basket lifts it into the kids' room or a second ramp rolls it to the dog (who creaks the kids' door upstairs). House 8, the moon house (budget 5, par 4, the highest), combines everything: the lure choice (red dot or toy mouse), a string on the kitchen door, the basket, the dog carrying the cookie up the stairs, a ball that sends the dog to creak the door open first, and a toy mouse rolled into the crib so the grown-up comes down and opens the door quietly; a wedge on the kitchen door is the trap. The six older houses are untouched (identical solver results); `PART_TYPES` gains `basket` at the end and only houses whose inventory has a basket carry the `lifted` list in their state.
- The ending (wordless, about 13 s; it starts by itself 3 s after the last house's win screen, or on the button; the button skips it after a short guard): the camera leans in on the kids, who sit up, break the cookie in two and eat a half each (crumbs, little hearts); then the camera pulls back and the lights go out room by room, the kids' room last; a big sleepy moon rises and looks in on the sleeping house; then the picker.
- Living room: a settings card on the picker (a speaker with bars): quieter, louder (five bars, 0 to 5, saved), reset progress behind a one-second hold with a red ring (clears stars, blue stars and seen intros; keeps the volume), back. Attract mode: 25 s alone on the title starts a demo that builds a known solution piece by piece and runs it, cycling the houses, silently; any input returns to the title and starts nothing.
- TV-safe layout: every HUD element and the built house sit inside a 5% margin (48..912 x 27..513 logical). The meter moved in from the corner, the tray is inset (its slots shrink to fit up to 14), the go/skip button and the run tokens moved inwards, and the camera fits the house inside the safe width and between the meter and the tray. The renderer reports each HUD rectangle (`hudRects()`, `window.__game.hud`), and the browser check asserts them on every screen at 1920x1080 and 1280x720. The canvas backing store follows the window size.
- Picker: a progress strip (8 gold and 8 blue star slots), the players card and the settings card in a left column, eight houses in two rows of four. Saves become `{v: 4, solved, par, volume}`; v3, v2 and array saves still load.

## Milestone 5 changes (polish)

- Picker: a top strip holds the players card, the progress stars (8 gold over 8 blue), the settings card and a new title card (a little picture of the title screen); below it the houses, three big cards per page (240x296 logical, above the Milestone 3 size of 212x226), pages of 3, 3 and 2 with page dots and arrows. Left/right order: players, houses 1 to 8, settings, title; moving onto a house on another page turns the page (a short slide). The title card returns to the title, where the attract mode starts again after 25 s alone.
- Par pips while building: top right, mirroring the noise meter at the top left: a blue star and one ring per par piece; a placed piece fills a ring blue, a piece beyond par is a red pip and the star becomes an empty outline; while a piece's ghost is out, its pip blinks. The win screen uses the same pips (`parPips()` in render.js).
- One small go/skip/next button (72x70 logical) in the strip under the house for the intro, tour, win, ending and attract; those screens keep a fitted house above the strip. The button steps aside (hides at once, fades back in 300 ms later) whenever a creature is under it. In the ending it fades in at 1.2 s, the same moment the button starts to skip (the win screen also takes the button from 1.2 s).
- Consistency pass (each habit bubble, failure reason and screen seen in shots/gallery/): the `catMouse` bubble now plays the toy mouse first, and its tour stop lasts two bubble cycles (before, one cycle only ever showed the red dot); a failure beat plays its bubble once and holds the last frame (it used to restart and be cut off); `goingRound` (the cookie rolls back and forth between two ramps) gets a bubble of its own showing exactly that (it had none); bubbles are kept inside the TV-safe area (at the ends of a zoomed-in house they were cut off) and are part of the safe-margin check; the crescent moon is drawn only on the title, players and settings screens (it peeked out behind the picker strip and the par pips).
- Sound: the basket lift had no sound (now a pulley squeak), the grown-up's quiet door used the loud creak (now a soft latch), the cat's knock and the dog's pick-up shared the menu tap (now their own). Every sound has a level trim from an offline measurement so that events with the same noise sound equally loud and louder events sound louder (quiet, noise 0, about -38; noisy, noise 1, about -32; loud, noise 2 and 3, about -26; menu cues about -36; K-weighted loudest 100 ms at volume 4). The loud door creak was quieter than a quiet plop before. Nothing peaks above -15 dBFS at the loudest volume.
- Input: a held direction repeats after 450 ms, then every 170 ms, on keyboard and gamepad alike (before: the keyboard's own repeat, and none on the gamepad); losing focus releases a held button (a lost key-up used to leave the button stuck, so the next press was ignored).
- Timings: intro 5.6 s; tour stop 2.6 s (one bubble cycle; 5.2 s for the cat's two lures); failure beat 3.6 s (one bubble cycle plus a 1 s hold); rewind 1.5 s; win: the button works from 1.2 s, when the next button shows; ending 13 s, skippable from 1.2 s; attract: a piece every 0.7 s, hold 2.6 s.
- The engine is unchanged (identical solver results).

## Visual direction

Storybook cutaway house seen from the side, like a doll's house at night. Warm lamp-yellows against deep blue, soft shapes, big readable silhouettes, chunky icons instead of text. Creatures have exaggerated expressive faces and sleepy animations. All art is original and drawn procedurally/vector at first.

## Known risks

- Exact repeatability of creature behaviour (mitigated by integer ticks, seeded PRNG, fixed event order, no Math.random/Date in the engine).
- Readability on a TV from the sofa for ages 4-7: no text dependence, large targets.
- Levels with too few or too many valid routes; hard to tune without playtesting.
- Roku port: BrightScript limits; keep engine data as plain structures and avoid language-specific features.
- Failure must stay funny, not frustrating.

## Open questions for Michael

Answered by the hub on Michael's behalf (DECISIONS.md, 26 Nov 2026); Michael can overrule any.

1. Discrete tick-based grid simulation? ANSWERED: yes, step-by-step grid; look physical through animation between ticks.
2. Placements per turn / undo? ANSWERED: one placement per player per turn; a player may take back their own last piece before the run; after a failed run the machine stays as built.
3. Who confirms go? ANSWERED: whoever holds the remote, with a short hold-to-confirm. No agreement screen.
4. Creatures and houses in the first version? ANSWERED: cat, dog, baby, one parent, one house, plus a few inert parts (ramp, string, ball, red dot).
5. Sound? ANSWERED: yes, made in code and small (snores, creaks, a meow), with a mute.
6. Failure replay? ANSWERED: play through to the moment someone wakes, hold a short funny beat (parent in the doorway), then rewind and mark the step that went wrong.
7. Names or look for the household? STILL OPEN. Milestone 1 uses generic storybook names, all in src/config.js; no real family names.
