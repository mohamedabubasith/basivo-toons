# basivo-toons

**Animated story shorts for Claude Code, rendered on your own machine.**
Flat 2D cartoon characters with ink outlines in a painted, colourful 3D world, gliding cameras, free narration,
an original synthesized score and sound effects. Claude writes the story, builds the shots in three.js inside
Remotion, checks stills, renders and runs a frame-by-frame QA.

- **No AI video model and no paid service.** Everything is code, rendered locally or on a free GitHub Actions runner.
- **Real animation:** walking, acting, moving props and cameras, not still pictures with a zoom. 60 fps by default.
- **A film-grammar camera kit:** shot sizes, angles, over-the-shoulder, two-shots, tracking, arcs, cranes, whip pans,
  dolly zoom, focus pulls, thirds and look room, worked out for any frame size.
- **Free narration** with Kokoro voices and word timings, so every reaction lands on its word.
- **Original sound:** effects and music are synthesized from code, ducked under the voice, mixed to -14 LUFS.
- **Checks before you spend a render:** stills, contact sheets, a camera and mistakes checklist, and frame QA.

## Demo

[![basivo-toons demo: tap to play](docs/demo-poster.jpg)](https://mohamedabubasith.github.io/basivo-toons/)

A 50-second short made with this plugin: three shopkeepers introduce the Know This Daily, Map The News and
Cheese Pull Club channels, then the basivo-toons studio shows how the video itself was built.
[Watch the video](https://mohamedabubasith.github.io/basivo-toons/) or [on YouTube](https://youtube.com/shorts/LHvPB8oqPSI).

## Install
```
/plugin marketplace add mohamedabubasith/basivo-plugins
/plugin install basivo-toons@basivo
```
Needs Node 20+, ffmpeg, Python 3 with `numpy scipy pillow`, and [uv](https://docs.astral.sh/uv/) for the voice.
Check with `toon.py doctor`.

## Use
```
/toon "How 74 soldiers knocked down a bridge by walking" 60
```
Claude follows the `toon` skill: facts and script, voice, cast, world, shots, stills for you to see, sound, render,
QA, and the final mp4.

## Helper CLI (`scripts/toon.py`)
| Command | What it does |
|---|---|
| `doctor` | checks node, ffmpeg, Python packages and the voice |
| `init <dir>` | new project from the engine template |
| `new <dir> <name> [--size 1080x1920] [--fps 60]` | copies the example to `src/videos/<name>` and registers `<Name>Short` at your frame size (`WxH`, or `9:16`, `16:9`, `1:1`, `4:5`) and frame rate (60 by default) |
| `voice <script.txt> <outdir>` | Kokoro narration: `voice.wav` + `words.json` |
| `stills <dir> <comp> <frames>` | test stills (bundles once); prints each still's framing check, text included |
| `sheet <out.jpg> <imgs...>` | contact sheet |
| `framing <dir> <comp>` | checks every frame at the video's size: no tiny characters, no cut heads, no closer than head and shoulders |
| `render <dir> <comp> <out.mp4>` | final render (`--scale 4/3` = 1440x2560 for 9:16); runs `framing` first and stops on a fail |
| `info <dir> <comp>` | the composition's output size, fps and frame count (JSON) |
| `mux <video> <mix.wav> <final>` | puts the real sound on the render |
| `qa <dir> <final.mp4>` | black, white, frozen and pop frames, loudness, sheets |
| `kenney <dir> <zips...>` | unpacks the optional Kenney CC0 props |
| `assets <dir> --theme village\|horror` | downloads and unpacks the theme's Kenney CC0 kits |
| `music <out.wav> --mood happy\|scary --seconds N` | a mood score of any length from the built-in synth |

Render in the cloud: copy `workflows/render.yml` to your project's `.github/workflows/`.

## License
MIT

## Themes and moods

- Themes: `village` (sunny river town) and `horror` (moonlit graveyard, fog). Pick one in `themes.ts`.
- Music moods: `happy` and `scary`, made by the plugin's own synth (no music files).
- Preview: four art styles with 3D characters (full 3D cartoon, low-poly, clay, paper cut-out) in a test scene:
  run `toon.py assets <dir> --theme styles`, then render `StyleCartoon3D`, `StyleLowPoly`, `StyleClay` or `StylePaper`.
  Stories cannot pick a style yet.
- Bundled skills: seven three.js skills and four film-making skills (MIT, see NOTICE).
- 3D models by [Kenney](https://kenney.nl) (CC0).
