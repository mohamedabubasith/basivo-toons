# Changelog

## 0.2.0 (2026-12-08)
- Frame size is the user's and strict: `toon.py new --size WxH` (or `9:16`, `16:9`, `1:1`, `4:5`) sets the video's
  size; Root registers each video at its own size and the sheet keeps its aspect.
- `toon.py framing`: checks every frame at that size (biggest character at least 25 % of the height, whole heads
  inside the frame, nothing closer than head and shoulders, no long empty frames) in about a minute.
  `toon.py render` runs it first and stops on a fail. `toon.py stills` prints the check per still, text included.

## 0.1.0 (2026-12-07)
- First release: the `toon` skill and `/toon` command, the three.js + Remotion engine with the bridge example,
  synthesized music and sound effects, frame QA, free Kokoro narration with word timings (`toon.py voice`), project
  helpers (`init`, `new`, `stills`, `sheet`, `render`, `mux`, `qa`, `kenney`, `doctor`) and a GitHub Actions render
  workflow.
