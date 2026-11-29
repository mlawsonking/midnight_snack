# Milestone 3 - content and depth

Goal: more to play, not more teaching (DECISIONS.md 20 to 23). One new part (the door wedge), two new houses after the big house, and a second star per house for solving with the fewest pieces. Controls stay at left/right plus one button.

## The door wedge (pitched for this game)

A small wooden wedge pushed under a door. Its habit: **it holds its door just as it is**.
- It goes in a cell right next to a door (either side, open or closed), never on a creature's bed, the jar, the kids' bed or a stair head.
- Anything rolling into the wedge's cell stops there softly, with no noise (a wall or a closed door stops it with a thud, noise 2).
- A closed door with a wedge stays shut: the dog and the grown-up cannot open it (they rattle it once, noise 1, and wait), and a string tied to it cannot pull it open.
- Choices it creates: a quiet stop where the cookie should wait for the dog, against a ramp or a string; and interference: it can stop a ball that was meant to tip the jar, stop the cookie short of the kids' bed, or lock the dog or the grown-up out.

## Bots can verify

1. `levelList()` returns six houses in order: littlehouse, cottage, tallhouse, bighouse, then the two new houses (5 and 6). Each entry also carries `par`. `PART_TYPES` gains `'wedge'`; all other API is unchanged.
2. The four existing houses keep identical solver results: littlehouse 41 arrangements / 4 wins, cottage 7,953 / 161, tall house 795,004 / 633, big house 2,000,000 (capped) / 1,948.
3. Wedge rules (smoke tests): legal only next to a door; a rolling item entering its cell stops with a zero-noise `wedgeStop` event; a wedged closed door is never opened by the dog, the grown-up or a string; the blocked creature emits one `rattle` (noise 1).
4. Houses 5 and 6 each have at least 2 distinct winning routes (`routeOf`), failing arrangements (woke, stuck or timeout), and a list of known solutions that all win; `hint()` returns a legal piece from them. At least one winning route in each new house uses the wedge, and at least one wedge placement in each new house makes an otherwise winning machine fail (interference).
5. Par: every house stores `par` in its level data, equal to the solver's minimum pieces to win (littlehouse 1, cottage 2, tall house 3, big house 3, houses 5 and 6 from the solver). Some listed solution in each house wins with exactly `par` pieces.
6. `explain()` names the new failure causes: `doorWedged` (the dog, or a string, could not open a wedged door), `wedgeStopped` (the wedge stopped the cookie, or the ball meant for the jar, where nothing carries it on), and `wedgeRattle` for a woke run tipped by a rattle. Each comes with the `wedge` bubble. `tourStops()` and `reaction()` include the wedge in houses that have it.
7. Determinism: every listed solution in houses 5 and 6 gives an identical state hash over 100 runs; the solver's random-setup determinism check passes in all six houses.
8. `node test/solver.mjs all 2000000` completes and writes all six houses to test/solver-results.json; anything capped is reported with the piece count it is complete to.
9. The picker shows the players card plus six house pictures and stays readable at 1920x1080. Each house card shows the solved star and the par star slot, with the par number shown as dots, no words.
10. The win screen shows the par star when the house was solved in `par` pieces or fewer, and an empty par slot with the par dots otherwise. Earned par stars are saved in the existing localStorage key (`{v: 3, solved: {...}, par: {...}}`); older v2 saves and 3-entry arrays still load.
11. Keyboard-only browser check: the picker shows 6 houses; house 5 is won with a wedge in par pieces and the par star shows; the earlier flows (teaching house, fail beat, take-back, hint, migration, gamepad) still pass; zero console and page errors.
12. Screenshots at 1920x1080, DSF 1: picker.png (6 houses), house5-build.png, house6-run.png, par-win.png, wedge-bubble.png; each inspected.

## Only Michael and the kids can judge

1. The wedge's habit ("it holds the door still, and stops things softly") is understood from its bubble without words.
2. Houses 5 and 6 feel like a gentle step after the big house, not a wall, and their routes feel genuinely different.
3. The second star motivates replaying a solved house with fewer pieces rather than feeling like a chore or a scolding.
4. Wedge interference (locking the dog out, stopping the ball) is funny, not unfair.
5. Six house cards read from the sofa.
