# Camera: shoot it like a film crew

The viewer must always know who matters, where they are and where they are looking. Plan every shot the way a
director plans coverage, then write it with the camera kit (`src/videos/<name>/camera.ts`). Never type raw camera
coordinates when a kit shot can say it: the kit computes distance, height, lens and placement for the video's own
frame size, so a "medium shot" is a medium shot in 9:16, 16:9 and 1:1.

## 1. Plan the coverage (write it in SCRIPT.md before any code)
For each beat: **subject** (who the shot is about), **size**, **angle**, **move**, **focus**, and **why** (what the
viewer must feel or learn). A scene usually goes: establish the place → wide or full shot of who is in it → closer
as the emotion rises → inserts of the thing that matters → a reaction close-up → a wider shot to release.

## 2. Shot sizes (the kit's `Size`)
| size | frames | use it for |
|---|---|---|
| `ews` establishing | the place + a person at ~27 % of the height | where and when; at most ~1 s without a closer character |
| `ws` wide | whole body, lots of set | geography, entrances, a character small in a big world |
| `fs` full | head to toe | action, walking, body language |
| `mws` medium wide | knees up | two people talking, gestures |
| `ms` medium | waist up | most dialogue and narration |
| `mcu` medium close-up | chest up | emotion, important lines |
| `cu` close-up | head and shoulders | the strongest emotion; reactions; a scare. Tighter is forbidden on a face |
| `insert(point, metres)` | a prop or hand | the clue, the key object, the thing about to change |

Change size by at least one step at every cut on the same subject (a cut from `ms` to `ms` is a jump cut).

## 3. Angles and lenses
- `angle`: `eye` (neutral), `low` (power, menace, a child's view of adults), `worm` (extreme power or horror),
  `high` (smallness, loneliness), `bird` (overview, fate). `dutch(shot, deg)`: unease (4-8°), horror beats (10-15°).
- Lenses are set per size (wides 50-55° vertical, close-ups 30°: a longer lens flatters faces and softens the
  background). Override with `fov` only for an effect (a wide lens close to a face = distorted, comic or creepy).

## 4. Composition rules (the kit does them; know them to pick options)
- **Headroom:** eyes on the upper third line in medium and closer shots; a little space over the head, never a gap.
- **Rule of thirds:** `place: "left" | "right"` puts the subject on a third. `place: "lead"` leaves **look room**:
  the open side of the frame is the side the character faces or walks toward.
- **180° rule:** in a scene between two characters, keep the camera on one side of the line joining them
  (`two(a, b, size, { side })` and every single on that same side) so each keeps looking the same way on screen.
  Cross the line only with a visible move (`arc`) or a neutral shot straight down the line.
- **Shot / reverse shot:** dialogue = `ots(a, b)` then `ots(b, a, size, { shoulder: -1 })` (mirror shoulders), or
  singles of each from the same side of the line with matching sizes.
- **Eyelines:** in singles, a character looking at someone off-screen looks toward the side of the frame where that
  person is (same side every time).
- **Depth:** stage people at different distances; put a recognisable foreground prop in about a third of shots; keep
  the background softer than the subject in medium and closer shots.

## 5. Moves (motivated, never decoration)
Every move has a reason: follow action, reveal, or push emotion. A camera that moves for nothing reads as cheap.
| move | kit | when |
|---|---|---|
| push-in | `push(shot, f0, pct)` 0.15-0.35 %/frame, 0.6 on a punch word | rising tension, a realisation, a held line |
| pull-out | `pull(shot, f0, pct)` | reveal, loneliness, ending |
| zoom | `zoom(shot, f0, pct)` | next to walls where a dolly would hit them; snap zooms for comedy |
| tracking | `track(subject, size, { heading, side })` | follow a walker: side 90 truck alongside, 180 behind, 0 leading |
| arc | `arc(subject, size, fromSide, toSide, f0, dur)` | circle a character in a big moment; cross the line safely |
| crane | `crane(shotA, shotB, f0, dur, lift)` | rise to reveal a place, or descend into a scene |
| glide | `move(shotA, shotB, f0, dur)` or a `seq` key with `dur` | reframe within one shot (18-40 frames) |
| whip pan | `whip(shotA, shotB, f0, 4-8)` | energy, a sudden turn, a transition (cut in the blur) |
| dolly zoom | `vertigo(shot, f0, dur, 1.8)` | dread, shock (once per video at most) |
| hand-held | `handheld(shot, 0.5-1.5)` | POV, chase, horror; never on calm beats |
| impact | `shake(shot, [[f, strength]])` | hits, slams, thunder |

Moves ease in and out (smootherstep). Hold a frame still long enough to read (about 1 s plus the words in it).

## 6. Cutting
- Cut on action (mid-gesture, mid-turn) or on the voice beat; the next shot continues the motion (match on action).
- Hard cuts by default; a crossfade only for a jump in place or time; a whip pan or a white flash for energy.
- Shot length follows the beat: 1.5-4 s for most shots, longer for a reveal or a held emotion, shorter (0.7-1.2 s)
  only in an action burst. Vary it.

## 7. Focus (story.ts `DOF` table)
- Focus on the subject's eyes: `focus: eyes(subject)`; background blur by size: `cInf: blur("ms")` (wides sharp,
  close-ups soft).
- **Focus pull:** `focus: rack(eyes(a), eyes(b), f0, 18)` when attention moves from one character to another (or
  to an `insert` prop). Pull on the line or the sound that motivates it, not before.

## 8. Example (one scene)
```ts
import * as K from "./camera";
const KATHIR: K.Subject = { at: (f) => kathirAt(f), h: 1.5, face: 180 };  // a boy, feet position per frame
const PAATI: K.Subject = { at: [1.2, 0, -4], h: 1.7, face: 0 };
CAMS[4] = [
  { f: 400, s: K.establish([0, 1, -6], 8, { yaw: 30, elev: 25 }) },                     // the lane at night
  { f: 430, cut: true, s: K.track(KATHIR, "fs", { heading: 180, side: 90 }) },          // he walks, we truck alongside
  { f: 490, cut: true, s: K.push(K.shot(KATHIR, "mcu", { side: 30, place: "lead" }), 490, 0.25) }, // he hears something
  { f: 540, cut: true, s: K.ots(KATHIR, PAATI, "mcu") },                                // over his shoulder: Paati
  { f: 600, cut: true, s: K.dutch(K.shot(PAATI, "cu", { angle: "low" }), 10) },          // the scare
];
// DOF table row (rows stay in frame order): { f: 540, cInf: K.blur("mcu"), focus: K.rack(K.eyes(KATHIR), K.eyes(PAATI), 540, 18) },
```
`h` is the character's drawn height (feet to top of head or hat, in metres) and `eye` the eye height as a fraction
of it (0.85 bare-headed, ~0.7 under a tall hat). Check both on the first still of each character.

## 9. Check
- The kit only knows the subject, not the set: a pole, wall or tree may stand between lens and subject. Look at
  every still; move the camera (`side`, `angle`) or the prop. `build.ts` culls blockers on the sight line, but not
  thin props like poles and hangers.
- `toon.py framing` checks every frame (`RULES` in `frame.ts`): biggest character at least 25 % of the height, whole
  heads inside the frame, nothing closer than head and shoulders, text inside the central 80 %; it warns about too
  much headroom and frames that cut a character at the ankles. Fix fails in the cameras, never in `RULES`.
- Then stills of every shot and key moment, a contact sheet, and look at each frame as a viewer on a phone.
