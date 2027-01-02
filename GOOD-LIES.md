# Good Lies checklist

Tick a box when it's done. New items go at the bottom of their section. Plans for version 2.0 are in the change list.

## Bugs

- [ ] Club buttons flicker after moving the map (fixed, needs a check on the phone)
- [x] A nine-hole course asked for holes 10 to 18 (1.3)
- [x] Mark ball looked greyed out near the green, and some marks were refused (1.3)
- [x] Re-tee after marking a ball stayed at the ball instead of going to the tee (1.3)
- [x] "Back to play" sat lower than the button beside it (1.3)
- [x] Holes without a map showed greens and tees from other holes (1.3)
- [x] Search and filters stopped working on the Rounds page after a range round (1.3.2)
- [x] Statistics review, 1.4.0. Every table, formula and source was checked, and these were wrong:
  - Typical three-putts a round were too high (2.4 at a 10 handicap, now 1.3). Typical greens hit at 15 and 20 were off (19% at 20, now 14%)
  - Typical greens hit by distance was 10 to 15 points too high. Typical putts made was too low from long range (9% at 15 feet for a 10 handicap, published 17%)
  - The short game was measured against one flat number at every distance. Now every spot has its own
  - Strokes gained and the Review used two different typical golfers. Now there is one
  - Up and downs were compared with a rate that counted something else
  - A first putt the app measured to the middle of the green was treated as if you had said it
  - Hitting short, or offline, was said to cost higher handicaps more than it does
  - A wind behind you was given the same help however far you hit it
  - Before you have a handicap, a hole now counts for at most par plus five, as the rules say
  - Shots that couch mode hit for you counted as real ones

## Feedback and changes

- [x] Swipe left to delete a saved round, with Undo (1.2.1)

From the first live round:

- [x] Closest course first (1.3)
- [x] More than one course at a club, and a way to add your own (1.3)
- [x] Map mode that doesn't assume anything: you set the tee, the balls and the green (1.3)
- [x] Add a ball or green you forgot: press and hold the map (1.3)
- [x] One finger moves the map, two zoom and turn it (1.3)
- [x] Scorecard opens from the line above the buttons, not from the map (1.3)
- [x] Undo with no limit (1.3)
- [x] Ask before resetting a hole to the tee, then breakfast ball or not (1.3)
- [x] Bigger numbers, color for temperature and wind, a better windsock (1.3)
- [x] Tee boxes drawn like the greens, with a white underglow (1.3)
- [x] You are a blue dot with a glow (1.3)
- [x] "Return to me" instead of "Return to tee" (1.3)
- [x] New target marker: a crosshair, with a golf ball as a choice in the profile (1.3.2)
- [x] Putts start at one and count up (1.3.1)
- [x] Tap a score on the scorecard to go to that green and change it (1.3.1)
- [x] Adding, deleting or undoing a shot later changes the score and putts to match (1.3.1)
- [x] Yards uphill or downhill to the green, under the wind (1.3.1)
- [x] A link that isn’t a Good Lies map says so, and the sharing page mentions your first name (on the web now, in the phone apps with the next version)

From the statistics review:

- [x] Open any shot you marked to see what it was worth, what the typical golfer does from both ends of it, what it played like on a calm day, and how far off all that could be (1.4.0)
- [x] Each shot keeps the weather, the phone's own GPS accuracy and how the spot was placed. None of it adds a tap (1.4.0)
- [x] The first putt is a dashed guess until you tap the real length (1.4.0)
- [x] Tests for the numbers: `node tests/good-lies/model.cjs`, and `node tests/good-lies/habits.cjs` for habits (1.4.0)
- [x] Dropping where a lost or out of bounds ball went adds two strokes, as the local rule that allows it (E-5) says. Rounds saved before stay as they were (1.4.1)

From trying 1.4 on the iPhone:

- [x] The round review is shorter, and shows each shot on the real hole instead of a diagram (1.4.2)
- [x] "Worth remembering" at the end of a review said NaN instead of a number (1.4.2)

To check on the next round:

- [ ] The map keeps up with you while you walk
- [ ] Undo, press and hold, and the scorecard line feel right with a glove on
- [ ] Yardages match the signs
- [ ] Open a few shots afterwards. Do the numbers match how they felt?
- [ ] Go through the review. Is each shot where you remember it?
- [ ] Tap the real first putt length on a few greens, and see that the dashed guess goes solid

## Android only

- [x] Build and sign 1.3.2
- [x] Release 1.3.2 on GitHub
- [x] Build, sign and release 1.4.2. It covers everything since 1.3.2, and 1.4.1 was skipped
- [ ] Install 1.4.2 over 1.3.2 on an Android phone, and see that the saved rounds are still there
- [ ] Only if you want GitHub to build it by itself: add the two secrets, once, with `./android-key.sh`
- [ ] Check the colored temperature, wind and windsock on the locked screen

## Apple only

- [ ] Put 1.4.2 on the iPhone with `./iphone.sh`
- [ ] Lock Screen yardages blank with the always-on display (fixed, needs a check on the phone)
- [ ] Check the colored temperature, wind and windsock on the Lock Screen
