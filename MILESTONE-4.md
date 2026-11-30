# Milestone 4 - finish and living room

Goal (DECISIONS.md 31 to 33): a short finale (houses 7 and 8 and a wordless ending), living-room readiness (settings, attract mode, TV-safe layout at 1280x720 and 1920x1080), and progress on the picker. Still two directions plus one button everywhere. No Roku port yet.

## The basket lift (the one new part, pitched for this game)

A laundry basket hung on a rope through a hole in the ceiling. Its habit: **anything that rolls into it is hoisted up one floor, once.**
- It goes on a ground-floor cell (any floor that has a floor above it), never on a bed, the jar, the kids' bed or a stair head, and never under a stair head or the jar.
- Whatever rolls into the basket's cell first rides up to the cell above (a pulley squeak, `lift`, noise 1) and rolls on in the same direction with power 2. It is the mirror of the stairs.
- It goes up once. Whatever comes second rolls straight through the empty cell.
- Choices: the cookie can go up without the dog; interference: a ball or the toy mouse that reaches the basket first takes it up instead (the cookie is then left behind), and a fast cookie may come out upstairs in the wrong room.
- Habit bubble `lift` (a ball rolls into a basket, the basket rises through the ceiling, the ball rolls out upstairs), a tour stop, a ghost reaction and `explain()` reason `liftTaken` (something else rode the basket first).

## Bots can verify

1. `levelList()` returns eight houses in order: littlehouse, cottage, tallhouse, bighouse, crookedhouse, towerhouse, then house 7 and house 8, each with `par`. `PART_TYPES` gains `'basket'` (added last). All other API is unchanged.
2. `node test/solver.mjs all 2000000` gives exactly the same results as Milestone 3 for the six existing houses: littlehouse 41 arrangements / 4 wins / 1 route; cottage 7,953 / 161 / 4; tallhouse 795,004 / 633 / 4; bighouse 2,000,000 (capped) / 1,948 / 7; crookedhouse 29,225 / 91 / 4; towerhouse 37,577 / 88 / 3.
3. Houses 7 and 8 each have at least one win, at least 2 route families (`routeOf` tags), failing arrangements, and `par` equal to the solver's minimum piece count (`parMatchesSolver: true`; if a house is capped, it is complete up to at least `par` pieces). House 8 has the highest par of all houses, and its route families together use the lift, a string, a door opened by a creature (the dog or the grown-up), the dog carrying the cookie up the stairs, and both lures (red dot and toy mouse); the wedge is there as a trap (a wedge on the kitchen door beats the string).
4. Basket rules (smoke tests): legal only on a floor with a floor above, never under a stair head or the jar; the first item rolling into it rises one floor with a `lift` event (noise 1) and keeps rolling; it lifts only once; a ball that reaches it first takes it and the cookie stays behind (interference, `explain()` reason `liftTaken`, bubble `lift`). `tourStops()` and `reaction()` include the lift in houses that have it. Older houses have no basket spots.
5. Each new house: every listed solution wins (100 identical state hashes each), some listed solution has exactly `par` pieces, the empty house fails, `hint()` is legal, and random setups are deterministic.
6. Save: the storage key holds `{v: 4, solved, par, volume, ending}`; v3, v2 and 3-entry array saves load without losing stars. Reset progress clears stars, par stars, the ending flag and seen intros, keeps the volume.
7. Settings card (on the picker, after the houses): volume down / up (0 to 5, shown as bars), reset progress (needs a 1-second hold with a filling ring; a tap does nothing), back. Volume scales the master gain and persists.
8. Attract mode: after `CONFIG.attractMs` on the title with no input, a demo plays (pieces of a known solution appear one by one, then the run), cycling houses; any input (left, right or button) returns to the title without starting anything.
9. Finishing house 8 plays the wordless ending (screen `ending`: the kids break the cookie and share it, the lights go out room by room, the house sleeps); the button skips it (after a short guard) to the picker. It plays every time house 8 is won.
10. Picker: players card, settings card and eight house cards, with a progress strip of 8 gold and 8 blue star slots (filled for each earned). Every card and star is at least the M3 size in the 1280x720 screenshot's pixels scaled from 960x540 logical. (Result: NOT MET. With 10 cards inside the safe margin, house cards are 168x196 logical against 212x226 in Milestone 3, about 20% smaller; star slots kept their size. Left for Michael to judge from the sofa.)
11. TV-safe layout: every HUD element (text, tray slots, meter, tokens, picker cards, settings slots, the go/skip buttons, the back spot, win stars) and the built house in the build view lie inside the 5% safe rect (48..912 x 27..513 logical). The renderer reports these rectangles (`window.__game.hud`); the browser check asserts them on every screen at both 1920x1080 and 1280x720. The canvas backing store follows the window size.
12. Keyboard-only browser check at 1920x1080 and at 1280x720, 0 console and page errors: the picker shows 8 houses and the progress strip, house 7 is won with the basket, house 8 is won and the ending plays and is skipped, settings change the volume and reset progress with a hold (a tap does not), the attract mode starts by itself and any input leaves it, a v3 save migrates to v4. All earlier flows still pass.
13. Screenshots in shots/: house7-build, house8-run, ending, settings, picker8, picker-720 (1280x720), each looked at.

## Only Michael (and the kids) can judge by playing

1. The basket's habit ("whatever rolls in first goes up") is understood from its bubble without words, and losing it to a ball is funny, not unfair.
2. House 7 feels like a fair new idea and house 8 feels like a satisfying, hard-but-possible finale rather than a wall.
3. The ending is warm and short enough; the kids want to see it again rather than skip it.
4. The settings card is understandable without words (bars for loudness, the hold-to-reset ring is not pressed by accident).
5. The attract mode draws people in on the TV and is not annoying when the game is left on the title.
6. Everything reads from the sofa on the real TV at 1280x720 and 1920x1080, and nothing is cut off by the TV's overscan.
7. The progress strip on the picker motivates finishing the stars.
