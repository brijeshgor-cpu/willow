# Willow changelog

Physics decisions, parameter changes, test results and known limits. Bump `VERSION` in `src/config.js` and `CACHE` in `sw.js` with every release.

## 0.4.1 (2026-12-21): new menu
The menus now show a close-up of the batter, without the scoring zones, fading into the options. One large Bat button, a swatch of the chosen pitch beside it, a row of mode cards with icons, and icon buttons for help, statistics and settings. The menu still never scrolls, down to 568 by 320. No gameplay changes.

## 0.4.0 (2026-12-21): pitches, a target and bigger moments
No changes to the bat, collisions, zones or run values. On the standard pitch the bowling is unchanged too.

- **Pitches in play.** Endless innings can be played on standard, green, hard, dusty or cracked, or a surprise each innings. Each has its own surface settings, its own extra deliveries from the first ball, its own look and its own best score. Existing bests stay with the standard pitch. The daily over has a pitch of the day, the same for everyone.
- Pitch and adaptive bowler are now chosen on one **Set up** screen, next to Bat.
- **Target.** The score shows what to chase: your best, then the next landmark. It stays quiet when the target can no longer be reached. The results panel says how close you came.
- **Moments.** A heavier crack and an echo off the middle, a crowd that fills with the score and cheers or groans, dust off the pitch, sparks and a small camera kick. A six slows down for its last fifth of a second.
- Slow motion only starts once a six is certain and the ball is clear of the bat. It runs the struck ball on with the same physics: 572 of 572 sixes foreseen, no false alarms, under 2 ms. Sixty scripted innings were identical ball for ball with effects on and off. The reduced motion setting turns off the movement.

| Pitch | Thumb batter, 300 innings | Shot-picker, 70 to 90 innings |
|---|---|---|
| Standard | 15.7 | 51.8 |
| Cracked | 15.5 | 38.3 |
| Dusty | 12.4 | 47.7 |
| Hard | 12.0 | 41.5 |
| Green | 10.9 | 46.8 |

- Tried and rejected: hard at restitution 0.82 halved scores (7.7).

## 0.3.3 (2026-12-21): menu fits one screen
Playtest feedback: the menu had to be scrolled on a phone held sideways. The modes are now two columns of tiles, the adaptive switch sits beside Bat, and How to play and Settings are in the header. The browser checks fail if the menu ever scrolls, down to 568 by 320. No gameplay changes.

## 0.3.2 (2026-12-21): high scores
The statistics page opens with the best result in every mode, including modes not played yet. Replaces the "Bests" table lower down. No gameplay changes.

## 0.3.1 (2026-12-21): new app icon
One bat and one ball, drawn large enough to read on a Home Screen, with a smaller version for round Android icons. No gameplay changes.

## 0.3.0 (2026-12-21): adaptive bowler
Optional switch under **Bat**. It has its own best score, so the normal record stays comparable. No changes to batting, bounce or zones.

- **What it learns.** For each delivery type, how often you get out or play a dot; whether you swing too early or too late; whether you keep hitting full balls to the boundary. Recent balls count most. It watches every innings except nets, even with the switch off, and is saved on the device. Resetting statistics clears it.
- **What it changes.** Only how often each type is bowled. Each choice uses finished balls and is fixed before release. Nothing changes until it has seen about 10 recent balls.
- **Limits.** 30% of balls ignore it, no type passes 28% of the adapted mix, and every type still comes.
- **Timing.** Read from where the bat was when the ball reached or passed it. A leave or a still bat is not counted.
- **Results panel** says what the bowler has noticed, in at most two points.
- **Effect.** Thumb-like batter, 600 innings: average 14.0 with the learning switched off (random numbers otherwise used the same way), 11.5 with it on, about 18% harder. Most of that comes from the weakness part. Changing the limits moved it very little.
- Found in testing: a good player's single mistake was read as a big weakness, so failure rates are now compared with at least 15%. A touch after the ball had gone past was read as good timing; it now counts as late.

## 0.2.0 (2026-12-21): power from the thumb
Playtest feedback: fours and sixes were too hard, with not enough momentum. Measured with a thumb-like swipe (0.24 s, three quarters of the stick, 45 ms timing error, each version at its own best timing, 45 innings):

| | Boundaries per ball | Average innings |
|---|---|---|
| 0.1.1 | 3% | 9 |
| 0.2.0 | 28% | 20 |

- **Cause.** The bat only tracked the thumb, and its damping worked against its own movement, so a slower thumb always meant a slow bat. Raising the strength limits alone barely helped. The automated batters swiped in 0.1 s, which hid it.
- **Fix.** Damping now works against the thumb's smoothed speed (`throwGain`, `throwTime`), so a flick throws the bat and it follows through. Force and torque are still capped and a still thumb still holds the bat still.
- Hands: torque 95 to 150 Nm, speed limit 19 to 26 rad/s. Blade: peak restitution 0.56 to 0.60, sweet spot width 0.17 to 0.21 m.
- Zones: right-hand 4 is now 0.35 to 2.5 m (was 0.5 to 2.3), and both the top and right-hand 6 zones are a little larger.
- Letting go of the joystick eases the bat home instead of snapping it.
- Tried and rejected: `throwGain` 1.6 with restitution 0.66. More sixes, but innings fell to about 8 balls.
- New `thumb` automated batter, and a test that an ordinary swipe can reach the boundary.
- The automated batter table under 0.1.0 is out of date. At 0.2.0 the averages are random 2, same swing 17, thumb 17, shot-picker 58, look-ahead 39 (16 innings).

## 0.1.1 (2026-12-21): landscape on phones
- On a phone held upright the game is drawn a quarter turn clockwise, so it fills the screen even with rotation lock on. Touches are mapped back to match. Settings can turn it off.
- The lab links to the game. A first-time player had landed there with no way through.
- A new version now loads itself when it arrives at the menu, and is never assembled from stale browser cache.
- No physics changes.

## 0.1.0 (2026-12-21): phases 1 to 4

### Physics decisions
- **Custom engine.** One circle, one rotating bat, a flat pitch and a wicket do not need a general library, and the brief's hard part (swept contact against a rotating capsule) is what those libraries approximate.
- **Event-driven ticks.** 240 Hz fixed steps. Inside a step the earliest impact is found, resolved, and the rest of the step continues from there.
- **Swept bat contact** uses conservative advancement: each jump is the gap divided by the fastest it could close, so tunnelling is ruled out by construction.
- **The bat is a free rigid body** moved by a damped spring whose force and torque are capped. The caps apply before the coupling terms. Capping the final torque instead made the bat spin out of control.
- **Torque fades with speed** (`maxAngSpeed`), so faster thumbs swing faster but with a ceiling.
- **Sweet spot** comes from two things: effective mass at the contact point (rigid-body maths) and a smooth restitution curve along the blade. No random or timing bonus.
- **Stick mapping.** The blade points from a pivot above the stick's centre to the thumb. Measuring from the centre itself sent the bat over the top whenever a drag passed slightly high.
- **Dead balls.** When a struck ball lands, the same engine runs it forward. If it would stop short of every zone and the stumps, it is called a dot at once. Blocks used to hold up play for nearly four seconds.
- **One pitch surface** for delivered and struck balls. Seam movement is a tilt of the surface normal at the first bounce, and swing is a sideways aerodynamic force. Both are fixed at release.

### Parameter changes made during tuning
| Change | Why |
|---|---|
| Pitch restitution 0.62 to 0.75 | 95% of balls hit the stumps, so there was nothing to leave |
| Rolling drag 1.3 to 2.0 | Dead balls took too long to stop |
| Backward reach 0.34 to 0.26 m | The bat could brush the stumps at full stretch |
| Right-hand four zone starts at 0.5 m, was 0.6 | Too many firm ground shots were worth only one |
| Short balls bounce higher | They were reaching the batter on the way down |
| Slow balls that cannot clear the stumps are re-picked | The share threatening the stumps fell with difficulty instead of rising |

### Bugs found by testing
- A ball skimming the bails could freeze on top of them. A bail that is not dislodged now acts as solid.
- Every dismissal threw an error in the sound code, which also hid the replay button.
- Choosing a delivery could stall for 50 to 200 ms. It now takes under 1 ms typically and about 25 ms at worst on a desktop.

### Automated batters (Endless, 120 innings; 80 for skilled, 16 for expert)
| Batter | Mean | Median | 90th percentile | Centuries |
|---|---|---|---|---|
| Random flailing | 1.0 | 0 | 4 | 0% |
| Bat held still | 0.4 | 0 | 1 | 0% |
| Moves behind the ball, no swing | 0.1 | 0 | 0 | 0% |
| Same swing, 40 ms timing error | 9.8 | 7 | 26 | 0% |
| Picks a shot, 22 ms error | 50.9 | 22 | 147 | 16% |
| Looks ahead, 13 ms error | 61.1 | 68 | 117 | 19% |

The expert sample is small and swings by about 15 runs between runs of the tool. These are balance checks, not predictions of human scores.

### Known limits
- **Not yet playtested by people.** Feel, sensitivity defaults and the score targets in the brief need real thumbs.
- The bat swings in a plane beside the body, so it can cross in front of the legs and torso. The ball also passes the body: there is no pad contact or lbw.
- Safe ground shots score 1 every time, so a patient player can build slowly. Watch for this being dull in playtests.
- The ball and bat are drawn (and collide) slightly larger than real ones so they can be read on a phone.
- iPhone browsers do not support web vibration, and iPhone web apps cannot lock to landscape. Portrait works but is small.
- Daily over deliveries are identical for everyone. A shot could differ in the last decimal between browser engines.

### Held back, as the brief asks
Adaptive bowling, Test cricket, career and unlockable grounds wait until playtesting says batting is enjoyable. Pitch conditions exist in the nets only.
