# Changelog

## 0.4.0 (2026-12-18)
- Themes: `themes.ts` picks `village` (as before) or `horror` (night light and sky, close fog, cold grade, graveyard
  props in the same places). `toon.py assets <dir> --theme` downloads the Kenney CC0 kits itself (cached) and now
  also copies the kits' `Textures/colormap.png`, which the GLB models need (missing before, so town props rendered
  untextured).
- Music moods: `engine/audio/moods.py` and `toon.py music --mood happy|scary --seconds N`: any length, seeded,
  ends on the home chord, -20 LUFS integrated before the mix.
- Bundled skills (MIT, credited in NOTICE): `threejs-animation`, `threejs-loaders`, `threejs-materials`,
  `threejs-shaders`, `threejs-lighting`, `threejs-postprocessing`, `threejs-textures` (CloudAI-X/threejs-skills) and
  `camera-framing`, `camera-lens-and-movement`, `camera-lighting`, `direct-performance` (DenisHumen/cinema-skills).
- Preview: art styles. `src/videos/styles/Styles.tsx` is a 4 s test scene with 3D characters (Kenney Mini Characters,
  CC0, 32 animations) drawn four ways: compositions `StyleCartoon3D`, `StyleLowPoly`, `StyleClay`, `StylePaper`.
  Models: `toon.py assets <dir> --theme styles`. Stories cannot pick a style yet.
- `toon.py assets` gives each kit its own texture names, so kits that share `Textures/colormap.png` no longer clash.

## 0.3.0 (2026-12-09)
- Camera kit (`camera.ts`): name shots like a film crew (`shot` with sizes ews/ws/fs/mws/ms/mcu/cu, angles eye/low/
  worm/high/bird, thirds and look room; `two` with the 180-degree rule; `ots`, `pov`, `insert`, `establish`) and
  moves (`push`, `pull`, `zoom`, `track` with lag and lead room, `arc`, `crane`, `move`, `whip`, `vertigo`,
  `handheld`, `dutch`, `shake`), plus focus (`eyes`, `rack` focus pulls, `blur` per size). It computes distance,
  height and lens for the video's own frame size. `scripts/camera_check.mjs` asserts the framing maths at 9:16,
  16:9 and 1:1. `references/CAMERA.md` rewritten as a film-grammar guide (coverage, sizes, angles, composition,
  motivated moves, cutting, focus).
- 60 fps by default: `format.ts` holds the size and `OUT_FPS`; story timings stay in 30 fps story frames and each
  output frame poses the story between them. `toon.py new --fps`, stills take story frames, QA scales shots to the
  video's fps.
- Render: `--scale 4/3` by default (exact; `1.3333` gave 2559.936 px and Remotion refused it); `toon.py info`
  prints a composition's output size, fps and frames. Drafts only use `post.dpr` 0.5.
- Framing check warns about too much headroom in close shots and frames that cut a character at the ankles.
- `bridge_shots.py` writes `out/<name>/shots.json` for any video.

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
