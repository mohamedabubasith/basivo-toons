---
name: toon
description: Make a 20-70 s vertical animated story short (flat 2D cartoon characters with ink outlines in a painted, colourful 3D world, gliding cameras, narration, synthesized music and sound effects), rendered with three.js inside Remotion on the user's own machine or on GitHub Actions. No AI video model, no paid service, no account. Use when the user asks for an animated short, a cartoon story video, a "2D characters in 3D" video, an animated explainer or history story, or says "use the toon skill" or "/toon".
---

# toon: animated story shorts

The engine is a Remotion project with one worked example, **The Bridge That Fell for a Song** (`src/videos/bridge/`,
67 s, 1080x1920, 30 fps). Every new short starts as a copy of it: the look lives in the engine values, the story lives
in `story.ts` (shots + cameras), `build.ts` (world layout) and `cast.ts` (characters and their roles).

`T='sh "${CLAUDE_PLUGIN_ROOT}/scripts/run" toon.py'` (if `CLAUDE_PLUGIN_ROOT` is unset, use the folder that holds this
plugin's `scripts/`).

## Rules
- Story, characters, voice and script are always the user's own or newly written. Never copy another creator's
  characters, shots or script. Name no other channel in a video or its description.
- One video = one new cast (new head shapes, heights, builds, clothes, colours). Never re-use a previous cast.
- Jokes and claims in a true story are real, sourced facts.
- English narration by default, one steady voice, no music under the first word.
- Captions are off by default (the engine has none); add them only if the user asks.
- Ask only for the topic (or script), the length and the frame size if the user has not given it (default 1080x1920,
  9:16). Decide everything else, state the choices in one line, and build.
- **The frame size is the user's and it is strict.** Create the video at that size (`new --size`), design every
  camera for it, and never crop, letterbox or reframe afterwards. `toon.py framing` must pass before any render:
  the biggest character at least 25 % of the frame height (40-60 % for a full figure), every placed character's
  whole head inside the frame, nothing closer than head and shoulders, any text inside the central 80 %.
- Show the user stills before the full render; show the final mp4 and be honest about weak spots. Never claim it is
  perfect.

## Pipeline (tick every step)
1. **Check the machine:** `$T doctor`. Fix what is missing first (node 20+, ffmpeg, numpy/scipy/pillow, uv).
2. **Project:** `$T init <dir>` once per machine/folder, then `$T new <dir> <name> --size <WxH> [--fps 60]` per video
   (also `9:16`, `16:9`, `1:1`, `4:5`). That creates `src/videos/<name>/` (size and frame rate in its `format.ts`),
   registers composition `<Name>Short` at that size and its framing check `<Name>ShortFraming` in `src/Root.tsx`, and
   copies the sound scripts to
   `audio/<name>/`. Props: `$T assets <dir> --theme <theme>` downloads the theme's Kenney CC0 kits (cached in
   `~/.cache/basivo-toons`) and unpacks the models and their textures; without them the world has fewer props.
   **Theme:** set `THEME` in `src/videos/<name>/themes.ts` to fit the story: `village` (sunny river town, day and
   golden hour, the default) or `horror` (every shot at night: moonlit blue sky, close fog, cold low-saturation
   grade, the village props swapped for crooked pines, gravestones, crypts, coffins, pumpkins and candles). Run
   `assets` for that theme. **Music mood:** `$T music <dir>/audio/<name>/score.wav --mood happy|scary --seconds N`
   (happy: major, 118 bpm, plucks and glockenspiel; scary: minor, 66 bpm, drone, out-of-tune music box, heartbeat,
   rising swell). Same `--seed` = same music; pick the length of the cut so it ends on the home chord.
3. **Topic and facts.** One surprising story with a visible cause and effect, plus one everyday comparison that
   explains it. Put facts and sources at the top of `SCRIPT.md` (example: `references/SCRIPT_example.md`).
4. **Script** at about 3.7 words/s (20 s ≈ 70 words, 60 s ≈ 220 words). Beats:
   hook (the absurd fact in one line, first 3 s) → setting (when, where) → action in 3-4 rising steps → the snap →
   a dry "Luckily... / Unluckily..." pair → the explanation through the everyday comparison → the consequence → a
   callback twist ending. Never narrate what the picture already shows. Write `script.txt` (blank line = longer pause).
5. **Voice:** `$T voice script.txt <dir>/public/<name>/vo` → `voice.wav` + `words.json` (start, end, frame per word).
   Free Kokoro voices: `bm_george` (default, British male storyteller), `am_michael`, `bf_emma`, `af_heart`.
   Word times are estimates: listen to the key words and fix `words.json` by hand. Everything is timed to it.
6. **Cast** (`cast.ts`, drawn with the `Pen` API in `toon.ts`): write a one-line brief per character first (role,
   head shape, height, build, skin, hair/headwear, clothes with one real detail, signature prop). Check
   `references/CAST.md`. Render a test still of each character before animating them.
7. **World** (`build.ts`, `paint.ts`, `world.ts`, `lights.ts`): design for the topic. Write the layout numbers as
   comments first (ground height, building lines, key prop positions), 15-20 props per location, one hero prop with
   real detail, props that move. Light preset `day` or `golden` per shot.
8. **Shots and cameras** (`story.ts`): `SHOTS` (id, a/b frames, light, crowd mode, story time), `XFADE`, `FLASH_AT`,
   `CAMS` (keys `{f, dur?, cut?, s: f => {pos, look, fov, roll}}`), `KICKS`, `DOF`, `FOREGROUND`. First plan the
   coverage per beat in SCRIPT.md (subject, size, angle, move, focus, why), then write every camera with the **camera
   kit** (`camera.ts`: `shot`, `two`, `ots`, `insert`, `pov`, `establish`, `track`, `arc`, `crane`, `push`, `pull`,
   `whip`, `vertigo`, `handheld`, `dutch`, `shake`; focus with `eyes`, `rack`, `blur`) instead of raw coordinates.
   The bridge example's cameras are hand-placed for its own set and fail the framing check in places: replace them
   all. Each visual reaction lands 0-3 frames before its word in `words.json`. Follow `references/CAMERA.md`.
   **Frames everywhere are story frames at 30 per second** (story.ts, words.json, stills, the sound); the video
   plays at `OUT_FPS` (60 by default) by posing the story between them, so no timing changes with the frame rate.
9. **Stills before video:** `$T stills <dir> <Name>Short <f1,f2,...> --scale 0.5` (story frames; one per shot, plus every
   key moment); each still prints its framing check. Then `$T framing <dir> <Name>Short` checks EVERY frame (about
   a minute, nothing drawn) and lists each failing frame range with the reason. Fix every FAIL in the cameras or
   layout (never by loosening `RULES` in `frame.ts`). Then `$T sheet out/sheet.jpg out/stills/s_*.jpg` and LOOK at
   the sheet with `references/MISTAKES.md` in hand. Repeat until framing passes and every frame reads at a glance.
   Show the user the sheet.
10. **Sound** (`audio/<name>/`): mirror the picture's timing in `timeline.py` (shots, impacts, footfalls, swings:
    every sound tied to an on-screen event), design effects in `sfx.py`/`sfx_gen.py`, the score in `music.py`
    (original, synthesized by `instruments.py`), then `python audio/<name>/mix.py` → `mix.wav` + `cues.md`. Mix:
    voice leads at -14 LUFS (true peak -1.5 dB), music ducked under the voice, effects sparse. Lock the picture timing
    first: any later timing change means re-running the sound.
11. **Render:** `$T render <dir> <Name>Short out/<name>/video.mp4` (`--scale 4/3` by default = 1440x2560 for 9:16;
    `--scale 1` = the video's own size). Always draw the 3D at full size: the `post.dpr` input prop (0.5) is only for
    quick drafts and looks soft. `$T info <dir> <Name>Short` prints the output size, fps and frame count. It runs the framing check first and will not start while a frame fails. then `$T mux out/<name>/video.mp4 audio/<name>/mix.wav out/<name>/final.mp4` (Remotion writes a
    silent audio track; mux maps the real one).
12. **QA:** `$T qa <dir> out/<name>/final.mp4 out/<name>/shots.json` (shots.json from
    `python scripts/bridge_shots.py src/videos/<name>/story.ts`, in story frames; QA scales them to the video's
    fps): black/white/frozen/pop frames, loudness, sheets.
    Fix what it finds and re-render only if needed.
13. **Deliver:** give the final mp4 path, the contact sheet, and an honest list of what is still weak.

## Render on GitHub Actions (no local machine)
Copy `workflows/render.yml` into the video's repo as `.github/workflows/toon-render.yml`. It installs the engine,
renders the composition named in the run input on a free runner (CPU, about 4 frames/s at 1080x1920), muxes
`mix.wav` if present and uploads the mp4 as an artifact.

## Look values (from the bridge after four review rounds; all already in the engine)
- **Light** (`lights.ts`): day az 75 / el 48, shade cool only in shadow, sky #3e7fd2 → #b8d0ec, fog = horizon colour;
  golden backlit low sun, peach horizon #ffd08a, violet-blue shadows (never brown).
- **Ink** (`ink.ts`): world lines #030303, about 5 px near → 3 px far at 1080x1920; characters carry their own plum
  ink (#241726) and sit on the `NOINK` layer.
- **Lens blur** (`dofAt`): close-ups 12-16 px, medium 10-12, wides and aerials sharp. Focus on the front row's eyes.
- **Post** (`Bridge.tsx`): ink → lens pre → lens main → bloom (emissive only) → neutral tone map → grade, MSAA 4.
  Every pixel value scales with output height / 1920. Film grain stays off.
- **Characters** (`toon.ts`/`cast.ts`): bean heads (h/w .94), about 3.5 head-heights tall, stick limbs, ink-dot hands,
  14 expressions, blinks every 0.5-2.3 s, walk bob 5 %, lean 1-7°, planted stride, small contact shadow.
- Measured targets for every area: `references/reports/` (motion, depth, textures, characters, lighting, outlines,
  grade) and `references/STYLE_BIBLE.md`.

## Gotchas
- Every Remotion bundle copies `public/` into the temp folder and never deletes it: set `REMOTION_TMP` to a folder
  on a big drive, and clear old `remotion-webpack-bundle-*` folders when nothing is rendering (ask first).
- Cameras end up inside houses: `build.ts` culls anything blocking a camera's sight line; still check each move.
- Pixel-sized post values must scale with resolution (stills at 0.5, final at 4/3).
- Scratch `.ts` files inside `out/` break `tsc`: name them `.txt`.
- Kenney nature-kit materials are teal: `build.ts` recolours them by material name.
- 1080x1920 renders run about 4-10 frames/s locally (60 fps = twice the frames of 30); on CPU-only machines (GitHub
  runners) use `--gl swangle` (SwiftShader through ANGLE): `angle-egl` and plain `swiftshader` both fail there with
  "Error creating WebGL context".
