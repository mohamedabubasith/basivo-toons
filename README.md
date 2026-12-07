# basivo-toons

**Animated story shorts for Claude Code, rendered on your own machine.**
Flat 2D cartoon characters with ink outlines in a painted, colourful 3D world, gliding cameras, free narration,
an original synthesized score and sound effects. Claude writes the story, builds the shots in three.js inside
Remotion, checks stills, renders and runs a frame-by-frame QA.

- **No AI video model and no paid service.** Everything is code, rendered locally or on a free GitHub Actions runner.
- **Real animation:** walking, acting, moving props and cameras, not still pictures with a zoom.
- **Free narration** with Kokoro voices and word timings, so every reaction lands on its word.
- **Original sound:** effects and music are synthesized from code, ducked under the voice, mixed to -14 LUFS.
- **Checks before you spend a render:** stills, contact sheets, a camera and mistakes checklist, and frame QA.

## Demo

[![basivo-toons demo: tap to play](docs/demo-poster.jpg)](https://github.com/mohamedabubasith/basivo-toons/raw/main/docs/demo.mp4)

A 50-second short made with this plugin: three shopkeepers introduce the Know This Daily, Map The News and
Cheese Pull Club channels, then the basivo-toons studio shows how the video itself was built.
[Watch the video](https://github.com/mohamedabubasith/basivo-toons/raw/main/docs/demo.mp4).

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
| `new <dir> <name>` | copies the example to `src/videos/<name>` and registers `<Name>Short` |
| `voice <script.txt> <outdir>` | Kokoro narration: `voice.wav` + `words.json` |
| `stills <dir> <comp> <frames>` | test stills (bundles once) |
| `sheet <out.jpg> <imgs...>` | contact sheet |
| `render <dir> <comp> <out.mp4>` | final render (`--scale 1.3333` = 1440x2560) |
| `mux <video> <mix.wav> <final>` | puts the real sound on the render |
| `qa <dir> <final.mp4>` | black, white, frozen and pop frames, loudness, sheets |
| `kenney <dir> <zips...>` | unpacks the optional Kenney CC0 props |

Render in the cloud: copy `workflows/render.yml` to your project's `.github/workflows/`.

## Credits
The engine and the measured look reports come from
[claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) by Mr omi (MIT). See `NOTICE`.

## License
MIT
