"""basivo-toons: the helper CLI behind the toon skill.

  toon.py doctor                          check node, npm, ffmpeg, python packages, voice
  toon.py init <dir>                      new Remotion project from the engine template (npm install)
  toon.py new <dir> <name> [--size 1080x1920 | 9:16 | 16:9 | 1:1 | 4:5] [--fps 60]
                                          copy the bridge example to src/videos/<name> and register <Name>Short at
                                          the user's frame size (default 1080x1920) and frame rate (default 60)
  toon.py voice <script.txt> <outdir> [--voice bm_george] [--speed 1.0] [--lang en-gb]
                                          free Kokoro narration: voice.wav + words.json (word start/end/frame)
  toon.py stills <dir> <comp> <frames> [--scale 0.5] [--out out/stills/s_]   frames = STORY frames (30/s)
  toon.py sheet <out.jpg> <img> [<img> ...] [--cols 6]
  toon.py framing <dir> <comp>            check EVERY frame against the framing rules at the video's size
  toon.py render <dir> <comp> <out.mp4> [--scale 4/3]   (runs framing first; stops on a fail)
  toon.py info <dir> <comp>               the composition's width, height, fps and output frames (JSON)
  toon.py mux <video.mp4> <mix.wav> <final.mp4>
  toon.py qa <dir> <final.mp4> [shots.json]
  toon.py kenney <dir> <kit.zip> [<kit.zip> ...]   unpack the Kenney CC0 models the world loads
  toon.py assets <dir> [--theme village|horror|styles]     download the theme's Kenney CC0 kits and unpack the models it uses
  toon.py music <out.wav> --mood happy|scary [--seconds 30] [--seed 1]   a mood score from the audio engine

Standard-library Python; the voice step runs Kokoro through uv (or an installed kokoro-onnx).
"""
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ENGINE = HERE.parent / "engine"
CACHE = Path(os.environ.get("TOON_CACHE", Path.home() / ".cache" / "basivo-toons"))
KOKORO = {
    "kokoro-v1.0.int8.onnx": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx",
    "voices-v1.0.bin": "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin",
}
FPS = 30


def die(msg: str, code: int = 1):
    print(f"toon: {msg}", file=sys.stderr)
    sys.exit(code)


def run(cmd, cwd=None, check=True):
    print("$", " ".join(str(c) for c in cmd), flush=True)
    r = subprocess.run([str(c) for c in cmd], cwd=cwd)
    if check and r.returncode:
        die(f"command failed ({r.returncode}): {cmd[0]}")
    return r.returncode


def opt(args, name, default=None):
    if name in args:
        i = args.index(name)
        val = args[i + 1]
        del args[i:i + 2]
        return val
    return default


def npx() -> str:
    return "npx.cmd" if os.name == "nt" else "npx"


# ------------------------------------------------------------------ doctor
def doctor(_args):
    ok = True
    for tool, cmd in [("node", ["node", "-v"]), ("npm", ["npm", "-v"]), ("ffmpeg", ["ffmpeg", "-version"])]:
        p = shutil.which(tool)
        ver = subprocess.run(cmd, capture_output=True, text=True).stdout.splitlines()[0] if p else ""
        print(f"{'ok ' if p else 'MISSING'} {tool} {ver}")
        ok &= bool(p)
    if shutil.which("node"):
        major = int(re.sub(r"\D", "", subprocess.run(["node", "-v"], capture_output=True, text=True).stdout.split(".")[0]) or 0)
        if major < 20:
            print("MISSING node 20+ (Remotion 4 needs it)")
            ok = False
    for mod in ["numpy", "scipy", "PIL"]:
        r = subprocess.run([sys.executable, "-c", f"import {mod}"], capture_output=True)
        print(f"{'ok ' if r.returncode == 0 else 'MISSING'} python {mod}" + ("" if r.returncode == 0 else "  (pip install numpy scipy pillow: the sound and QA scripts need it)"))
        ok &= r.returncode == 0
    voice = shutil.which("uv") or subprocess.run([sys.executable, "-c", "import kokoro_onnx"], capture_output=True).returncode == 0
    print(f"{'ok ' if voice else 'MISSING'} voice (uv, or pip install kokoro-onnx soundfile)")
    sys.exit(0 if ok and voice else 1)


# ------------------------------------------------------------------ project
def init(args):
    if not args:
        die("usage: toon.py init <dir>")
    dst = Path(args[0]).resolve()
    if dst.exists() and any(dst.iterdir()):
        die(f"{dst} is not empty")
    shutil.copytree(ENGINE, dst, ignore=shutil.ignore_patterns("node_modules", "out"), dirs_exist_ok=True)
    run(["npm", "install", "--no-audit", "--no-fund", "--loglevel=error"], cwd=dst)
    print(f"\nproject ready: {dst}\nnext: toon.py new {dst} <name>   (and optionally toon.py kenney {dst} <kits.zip>)")


SIZES = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080), "4:5": (1080, 1350), "3:4": (1080, 1440), "4:3": (1440, 1080)}


def parse_size(v: str):
    if v in SIZES:
        return SIZES[v]
    m = re.fullmatch(r"(\d+)x(\d+)", v)
    if not m or int(m[1]) % 2 or int(m[2]) % 2 or not (240 <= int(m[1]) <= 4096 and 240 <= int(m[2]) <= 4096):
        die(f"--size {v}: use WIDTHxHEIGHT (even numbers, 240-4096, e.g. 1080x1920) or one of {', '.join(SIZES)}")
    return int(m[1]), int(m[2])


def new(args):
    w, h = parse_size(opt(args, "--size", "1080x1920"))
    fps = int(opt(args, "--fps", "60"))
    if fps not in (24, 25, 30, 48, 50, 60):
        die("fps: 24, 25, 30, 48, 50 or 60 (story timings stay at 30 story frames a second)")
    if len(args) < 2:
        die("usage: toon.py new <dir> <name> [--size 1080x1920] [--fps 60]")
    proj, name = Path(args[0]).resolve(), args[1]
    if not re.fullmatch(r"[a-z][a-z0-9_]*", name):
        die("name: lower-case letters, digits and _ only (e.g. last_train)")
    src, dst = proj / "src/videos/bridge", proj / "src/videos" / name
    if dst.exists():
        die(f"{dst} already exists")
    shutil.copytree(src, dst)
    fmt = dst / "format.ts"  # engines from before 0.3 keep W, H in Bridge.tsx and play at 30 fps
    if fmt.exists():
        t = re.sub(r"export const W = \d+, H = \d+;", f"export const W = {w}, H = {h};", fmt.read_text(), count=1)
        fmt.write_text(re.sub(r"export const OUT_FPS = \d+;", f"export const OUT_FPS = {fps};", t, count=1))
    else:
        b = dst / "Bridge.tsx"
        b.write_text(re.sub(r"export const W = \d+, H = \d+;", f"export const W = {w}, H = {h};", b.read_text(), count=1))
        fps = 30
    (proj / "audio" / name).mkdir(parents=True, exist_ok=True)
    for f in (proj / "audio").glob("*.py"):
        shutil.copy(f, proj / "audio" / name / f.name)
    comp = "".join(w.capitalize() for w in name.split("_")) + "Short"
    root = proj / "src/Root.tsx"
    s = root.read_text()
    six = "fps]" in s  # Root.tsx from 0.3 on carries the frame rate per video (0.3+)
    imp = (f'import {{ BridgeShort as {comp}, BRIDGE_FRAMES as {comp}_FRAMES, W as {comp}_W, H as {comp}_H, '
           + (f'OUT_FPS as {comp}_FPS, ' if six else "") + f'FramingProbe as {comp}Framing }} from "./videos/{name}/Bridge";\n')
    row = (f'  ["{comp}", {comp}, {comp}_FRAMES, {comp}_W, {comp}_H, {comp}_FPS],\n  ["{comp}Framing", {comp}Framing, 1, 64, 64, 30],\n'
           if six else f'  ["{comp}", {comp}, {comp}_FRAMES, {comp}_W, {comp}_H],\n  ["{comp}Framing", {comp}Framing, 1, 64, 64],\n')
    if six and not fmt.exists():
        die("this project's Root.tsx wants format.ts (engine 0.3) but the copied video has none")
    s = s.replace("// toon:imports", imp + "// toon:imports").replace("  // toon:videos", row + "  // toon:videos")
    root.write_text(s)
    print(f"composition {comp} at {w}x{h}, {fps} fps: src/videos/{name}/ (story.ts = shots + cameras, camera.ts = the camera kit, "
          f"build.ts = world, cast.ts = characters), sound: audio/{name}/")


# ------------------------------------------------------------------ voice
def _kokoro_files():
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, url in KOKORO.items():
        p = CACHE / name
        if not p.exists():
            print(f"downloading {name} (once) ...", flush=True)
            tmp = p.with_suffix(".part")
            urllib.request.urlretrieve(url, tmp)
            tmp.rename(p)
    return CACHE / "kokoro-v1.0.int8.onnx", CACHE / "voices-v1.0.bin"


def _weights(words):
    """Relative spoken length per word: vowel groups (syllables) + a pause after punctuation."""
    out = []
    for w in words:
        syl = max(1, len(re.findall(r"[aeiouy]+", w.lower())))
        pause = 2.2 if re.search(r"[.!?]$", w) else 1.2 if re.search(r"[,;:]$|\.\.\.$", w) else 0
        out.append(syl + 0.6 + pause)
    return out


def voice(args):
    if len(args) < 2:
        die("usage: toon.py voice <script.txt> <outdir> [--voice bm_george] [--speed 1.0] [--lang en-gb]")
    try:
        import kokoro_onnx  # noqa: F401
        import soundfile  # noqa: F401
    except ImportError:
        if not shutil.which("uv"):
            die("the voice needs uv (https://docs.astral.sh/uv/) or: pip install kokoro-onnx soundfile")
        sys.exit(subprocess.run(["uv", "run", "-q", "--python", "3.12", "--with", "kokoro-onnx==0.6.1", "--with", "soundfile",
                                 "python", str(Path(__file__).resolve()), "voice", *args]).returncode)
    import numpy as np
    import soundfile as sf
    from kokoro_onnx import Kokoro

    vname, speed, lang = opt(args, "--voice", "bm_george"), float(opt(args, "--speed", "1.0")), opt(args, "--lang", "en-gb")
    gap, para_gap = float(opt(args, "--gap", "0.35")), float(opt(args, "--para-gap", "0.8"))
    text, out = Path(args[0]).read_text(encoding="utf-8"), Path(args[1])
    out.mkdir(parents=True, exist_ok=True)
    model, voices = _kokoro_files()
    k = Kokoro(str(model), str(voices))
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip() and not p.strip().startswith("#")]
    sr, t, chunks, words = 24000, 0.3, [], []
    for pi, para in enumerate(paras):
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", " ".join(para.split())) if s.strip()]
        for si, sent in enumerate(sentences):
            if pi or si:
                t += para_gap if si == 0 else gap
            a, sr = k.create(sent, voice=vname, speed=speed, lang=lang)
            nz = np.nonzero(np.abs(a) > 0.01)[0]
            if len(nz):
                a = a[max(0, nz[0] - int(0.01 * sr)): nz[-1] + int(0.1 * sr)]
            d = len(a) / sr
            chunks.append((t, a))
            ws = sent.split()
            wt = _weights(ws)
            tot, acc = sum(wt), 0.0
            for w, x in zip(ws, wt):
                a0 = t + 0.03 + (d - 0.12) * acc / tot
                acc += x
                a1 = t + 0.03 + (d - 0.12) * acc / tot
                words.append({"word": re.sub(r"[^\w'-]", "", w), "text": w, "start": round(a0, 3), "end": round(a1, 3), "frame": int(a0 * FPS)})
            t += d
    total = t + 0.5
    buf = np.zeros(int(total * sr) + 1, np.float32)
    for t0, a in chunks:
        s0 = int(t0 * sr)
        buf[s0:s0 + len(a)] += a
    sf.write(out / "voice.wav", buf, sr)
    (out / "words.json").write_text(json.dumps(words, indent=1))
    print(f"voice.wav {total:.2f} s ({int(total * FPS)} frames), {len(words)} words -> {out}")
    print("word times are estimates from syllables: check the key words by ear and fix words.json before timing shots to them")


# ------------------------------------------------------------------ pictures
def stills(args):
    scale, prefix = opt(args, "--scale", "0.5"), opt(args, "--out", "out/stills/s_")
    if len(args) < 3:
        die("usage: toon.py stills <dir> <comp> <story frames, 30/s> [--scale 0.5] [--out out/stills/s_]")
    proj = Path(args[0]).resolve()
    run(["node", "scripts/stills.mjs", args[1], prefix, args[2], scale], cwd=proj)


def sheet(args):
    cols = int(opt(args, "--cols", "6"))
    if len(args) < 2:
        die("usage: toon.py sheet <out.jpg> <img> [<img> ...] [--cols 6]")
    out, imgs = args[0], args[1:]
    rows = (len(imgs) + cols - 1) // cols
    dims = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", imgs[0]],
                          capture_output=True, text=True).stdout.strip().split(",")
    th = 480
    tw = 2 * round(th * int(dims[0]) / int(dims[1]) / 2) if len(dims) == 2 else 270  # tiles keep the video's aspect
    inputs = sum((["-i", i] for i in imgs), [])
    scaled = "".join(f"[{i}:v]scale={tw}:{th}[v{i}];" for i in range(len(imgs)))
    blanks = cols * rows - len(imgs)
    pads = "".join(f"color=black:s={tw}x{th}:d=1[b{i}];" for i in range(blanks))
    tiles = "".join(f"[v{i}]" for i in range(len(imgs))) + "".join(f"[b{i}]" for i in range(blanks))
    layout = "|".join(f"{(i % cols) * tw}_{(i // cols) * th}" for i in range(cols * rows))
    run(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", f"{scaled}{pads}{tiles}xstack=inputs={cols * rows}:layout={layout}", "-frames:v", "1", out])
    print(out)


def framing(args):
    if len(args) < 2:
        die("usage: toon.py framing <dir> <comp>")
    return run(["node", "scripts/framing.mjs", args[1]], cwd=Path(args[0]).resolve(), check=False)


def _scale(v: str) -> str:
    """'4/3' or '1.5' -> the exact float Remotion needs (1.3333 gives 2559.936 px and Remotion refuses it)"""
    n, _, d = v.partition("/")
    x = float(n) / float(d or 1)
    if x <= 0:
        die(f"bad --scale {v}")
    return repr(x)


def info(args):
    if len(args) < 2:
        die("usage: toon.py info <dir> <comp>   (prints the composition's width, height, fps and frames as JSON)")
    return run(["node", "scripts/info.mjs", args[1]], cwd=Path(args[0]).resolve())


def render(args):
    scale = _scale(opt(args, "--scale", "4/3"))
    if len(args) < 3:
        die("usage: toon.py render <dir> <comp> <out.mp4> [--scale 4/3]")
    proj = Path(args[0]).resolve()
    if framing(args[:2]):
        die("framing check failed: no render until every frame passes (see the FAIL lines above)")
    run([npx(), "remotion", "render", "src/index.ts", args[1], str(Path(args[2]).resolve()), "--codec", "h264", "--crf", "16",
         "--scale", scale, "--gl", os.environ.get("TOON_GL", "angle")], cwd=proj)


def mux(args):
    if len(args) < 3:
        die("usage: toon.py mux <video.mp4> <mix.wav> <final.mp4>")
    run(["ffmpeg", "-v", "error", "-y", "-i", args[0], "-i", args[1], "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
         "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", args[2]])
    print(args[2])


def qa(args):
    if len(args) < 2:
        die("usage: toon.py qa <dir> <final.mp4> [shots.json]")
    proj = Path(args[0]).resolve()
    run([sys.executable, "scripts/short_qa.py", str(Path(args[1]).resolve()), "out/qa", *args[2:]], cwd=proj)


def _textures(zf, dst: Path):
    """the GLB models point at Textures/colormap.png next to them; copy the kit's GLB textures (first kit wins)"""
    for f in zf.namelist():
        if "GLB format/Textures/" in f and f.lower().endswith(".png") and not (dst / "Textures" / Path(f).name).exists():
            (dst / "Textures").mkdir(exist_ok=True)
            (dst / "Textures" / Path(f).name).write_bytes(zf.read(f))


def _retexture(glb: bytes, tag: str) -> bytes:
    """point a GLB's external Textures/<name>.png at Textures/<tag>-<name>.png (rewrites the JSON chunk)"""
    import struct
    n = struct.unpack("<I", glb[12:16])[0]
    j = json.loads(glb[20:20 + n])
    for im in j.get("images", []):
        if im.get("uri", "").startswith("Textures/"):
            im["uri"] = f"Textures/{tag}-{im['uri'][9:]}"
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    rest = glb[20 + n:]
    out = struct.pack("<I", len(js)) + b"JSON" + js + rest
    return glb[:8] + struct.pack("<I", 12 + len(out)) + out


def kenney(args):
    if len(args) < 2:
        die("usage: toon.py kenney <dir> <kit.zip> [...]   (Nature Kit + Fantasy Town Kit from https://kenney.nl, CC0)")
    proj = Path(args[0]).resolve()
    want = set()
    for w in (proj / "src/videos").glob("*/world.ts"):
        m = re.search(r"const KENNEY = \[([^\]]*)\]", w.read_text(), re.S)
        if m:
            want |= set(re.findall(r'"([^"]+)"', m.group(1)))
    dst = proj / "public/bridge/kenney"
    dst.mkdir(parents=True, exist_ok=True)
    got = set()
    for z in args[1:]:
        with zipfile.ZipFile(z) as zf:
            for n in zf.namelist():
                stem = Path(n).stem
                if n.lower().endswith(".glb") and stem in want and stem not in got:
                    (dst / f"{stem}.glb").write_bytes(zf.read(n))
                    got.add(stem)
            _textures(zf, dst)
    print(f"{len(got)}/{len(want)} models in {dst}" + (f"; missing: {', '.join(sorted(want - got))}" if want - got else ""))


THEME_KITS = {"village": ["nature-kit", "fantasy-town-kit"], "horror": ["graveyard-kit", "nature-kit"],
              "styles": ["mini-characters", "fantasy-town-kit", "nature-kit"]}


def kenney_zip(slug: str) -> Path:
    """Kenney has no fixed zip URL: open the asset page (cookies), ask /download-link/<hex("assets/<slug>")> for a
    signed URL with the same cookies + Referer, then fetch it. Zips are cached in ~/.cache/basivo-toons/kenney."""
    import http.cookiejar
    z = CACHE / "kenney" / f"{slug}.zip"
    if z.exists():
        return z
    page = f"https://kenney.nl/assets/{slug}"
    op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    op.addheaders = [("User-Agent", "Mozilla/5.0 (basivo-toons)")]
    try:
        op.open(page, timeout=60).read()
        req = urllib.request.Request(f"https://kenney.nl/download-link/{f'assets/{slug}'.encode().hex()}", headers={"Referer": page})
        url = json.loads(op.open(req, timeout=60).read())["url"]
        data = op.open(urllib.request.Request(url, headers={"Referer": page}), timeout=300).read()
    except Exception as e:
        die(f"could not download {slug} from kenney.nl ({e}); download the zip by hand from {page} and run: toon.py kenney <dir> <zip>")
    z.parent.mkdir(parents=True, exist_ok=True)
    z.write_bytes(data)
    return z


def assets(args):
    theme = opt(args, "--theme", "village")
    if not args or theme not in THEME_KITS:
        die("usage: toon.py assets <dir> [--theme " + "|".join(THEME_KITS) + "]")
    proj = Path(args[0]).resolve()
    zips = [kenney_zip(s) for s in THEME_KITS[theme]]
    if theme == "village":
        return kenney([str(proj), *map(str, zips)])
    dst = proj / "public/themes" / theme
    dst.mkdir(parents=True, exist_ok=True)
    for z in zips:  # every .glb of the theme's kits; the first kit wins on a name clash
        tag = z.stem  # kits share texture names (Textures/colormap.png): give each kit's its own name
        with zipfile.ZipFile(z) as zf:
            for f in zf.namelist():
                if f.lower().endswith(".glb") and not (dst / Path(f).name).exists():
                    (dst / Path(f).name).write_bytes(_retexture(zf.read(f), tag))
                elif "GLB format/Textures/" in f and f.lower().endswith(".png"):
                    (dst / "Textures").mkdir(exist_ok=True)
                    (dst / "Textures" / f"{tag}-{Path(f).name}").write_bytes(zf.read(f))
    print(f"{theme}: {len(list(dst.glob('*.glb')))} models in {dst}")


def music(args):
    mood, secs, seed = opt(args, "--mood", "happy"), float(opt(args, "--seconds", "30")), int(opt(args, "--seed", "1"))
    if not args:
        die("usage: toon.py music <out.wav> --mood happy|scary [--seconds 30] [--seed 1]")
    run([sys.executable, str(ENGINE / "audio" / "moods.py"), mood, str(secs), str(seed), str(Path(args[0]).resolve())])


CMDS = {"doctor": doctor, "init": init, "new": new, "voice": voice, "stills": stills, "sheet": sheet, "framing": framing, "render": render,
        "info": info, "mux": mux, "qa": qa, "kenney": kenney, "assets": assets, "music": music}

if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in CMDS:
        print(__doc__)
        sys.exit(2)
    sys.exit(CMDS[sys.argv[1]](sys.argv[2:]) or 0)
