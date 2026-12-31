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

To check on the next round:

- [ ] The map keeps up with you while you walk
- [ ] Undo, press and hold, and the scorecard line feel right with a glove on
- [ ] Yardages match the signs

## Android only

- [x] Build and sign 1.3.2
- [x] Release 1.3.2 on GitHub
- [ ] Only if you want GitHub to build it by itself: add the two secrets, once, with `./android-key.sh`
- [ ] Check the colored temperature, wind and windsock on the locked screen

## Apple only

- [ ] Put 1.3.2 on the iPhone with `./iphone.sh`
- [ ] Lock Screen yardages blank with the always-on display (fixed, needs a check on the phone)
- [ ] Check the colored temperature, wind and windsock on the Lock Screen
