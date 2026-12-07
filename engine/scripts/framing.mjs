// All-frames framing check of one video at its own frame size: renders the <comp>Framing probe once (it poses the
// world for every frame without drawing), prints the fails and warnings and writes out/framing-<comp>.json.
// usage: node scripts/framing.mjs <compositionId>      exit 1 = a fail (toon.py render will not start)
import fs from "node:fs";
import path from "node:path";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");
const [id] = process.argv.slice(2);
if (!id) { console.error("usage: node scripts/framing.mjs <compositionId>"); process.exit(2); }
const browserExecutable = process.env.CHROME_PATH || null;
const chromiumOptions = { gl: process.env.TOON_GL || "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.TOON_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id: id + "Framing", browserExecutable, chromiumOptions });
let res = null;
fs.mkdirSync("out", { recursive: true });
await renderStill({ composition, serveUrl, frame: 0, output: "out/.framing.png", browserExecutable, chromiumOptions, timeoutInMilliseconds: 1_800_000,
  onBrowserLog: (l) => { if (l.text.startsWith("TOONFRAMING ")) res = JSON.parse(l.text.slice(12)); else if (l.type === "error" && !/\.glb.*404/.test(l.text)) console.log("[error]", l.text.slice(0, 300)); } });
fs.rmSync("out/.framing.png", { force: true });
if (!res) { console.error("framing: the probe logged nothing"); process.exit(1); }
fs.writeFileSync(`out/framing-${id}.json`, JSON.stringify(res, null, 1));
console.log(`framing ${id} at ${res.size}, ${res.frames} frames`);
for (const w of res.warns) console.log("  warn", w);
for (const x of res.fails) console.log(`  FAIL frames ${x.a}-${x.b} (shot ${x.shot}, ${x.b - x.a + 1} frames): ${x.why}`);
console.log(res.fails.length ? `${res.fails.length} fail(s): fix these cameras/layouts before rendering` : "framing ok");
process.exit(res.fails.length ? 1 : 0);
