# Camera: moving and readable

The viewer must always know who matters and what is happening. Motion that hides the action is worse than no motion.

## Grammar
- Hard cuts only on big jumps of place or time. Everything else is a smooth glide of 18-40 frames (smootherstep).
- No static holds: every hold pushes in slowly (0.15-0.35 % per frame, 0.6 % on a punch word).
- Rolls up to 4-5°. No hand-held float. Impact shakes flip sign every frame and die out over about 7 frames.
- Vary the shot type sentence by sentence (macro detail, wide, follow, two-shot); never the same type twice in a row.
- Use a foreground prop in about a third of shots, and only one the viewer can recognise.

## Framing maths for any frame size
Vertical coverage = 2 · distance · tan(fov/2); horizontal coverage = that × width / height (0.5625 for 9:16, 1.78
for 16:9, 1 for 1:1, 0.8 for 4:5). Design for the video's own `W, H`; never assume 9:16.
- One character, medium shot: 3.5-5 m away at fov 40-50 (character fills 35-55 % of the height).
- Two characters 2-3 m apart: at least 6 m away at fov 55-60, and centre the camera between them.
- Never closer than head and shoulders (a figure taller than 2.5 frame heights), except a snap zoom passing
  through for at most 6 frames.
- Never a tiny-dot shot: the biggest character at least 25 % of the frame height (at most 15 frames below it in a
  whip pan), no frame without a character for more than a second.
- Every character placed in the frame keeps the whole head (and hat) inside it; extras at the side edges may be cut.
- Text inside the central 80 % of the frame, off faces.

## Before every shot
1. Decide the subject of the beat and put the camera on the side with a clear line of sight to them.
2. Characters are camera-facing cards: a camera "behind" someone still shows their face. For direction (running,
   pointing) prefer side or three-quarter views.
3. The camera must never be inside or behind geometry: walls, columns, stalls, rails, poles, lids, platforms.
4. When a camera path swings from one side of a character to the other, orbit round them at a safe radius; a
   straight blend between two far-apart cameras passes through the character's face.
5. A transit shot (drone flight between places) may show no character for at most a second.
6. Props closer than about 2 m to the lens become huge cut-off blobs: re-check props whenever a camera moves.
7. Keep faces and key action out of the bottom fifth if captions are on.

## Check
`toon.py framing` measures every frame against these rules (`RULES` in `frame.ts`) and must pass. Then render one
still per shot plus each key moment, make a contact sheet, and look at every frame: subject visible, right size,
not blocked, camera not inside anything.
