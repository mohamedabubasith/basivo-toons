// Render test stills of one composition: bundles once, then one JPEG per frame.
// usage: node scripts/stills.mjs <compositionId> <outPrefix> <frame,frame,...> [scale=0.5]
// Frames are STORY frames (30 per second, as in story.ts and words.json); a 60 fps video renders frame 2 x f.
// Set REMOTION_TMP to a folder on a big drive: every bundle copies public/ into the temp folder.
// Set CHROME_PATH to use your own Chrome/Edge; by default Remotion's own headless shell is used.
import fs from "node:fs";
import path from "node:path";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");
const [id, prefix, frames, scale = "0.5"] = process.argv.slice(2);
if (!id || !prefix || !frames) { console.error("usage: node scripts/stills.mjs <compositionId> <outPrefix> <frames> [scale]"); process.exit(2); }
fs.mkdirSync(path.dirname(path.resolve(prefix)), { recursive: true });
const browserExecutable = process.env.CHROME_PATH || null;
const chromiumOptions = { gl: process.env.TOON_GL || "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.TOON_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const inputProps = { framecheck: true }; // each still logs its framing faults (frame.ts)
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions, inputProps });
let check = null;
const onBrowserLog = (l) => {
  if (l.text.startsWith("TOONCHECK ")) check = JSON.parse(l.text.slice(10));
  else if (l.type === "error" && !/\.glb.*404/.test(l.text)) console.log("[error]", l.text.slice(0, 300));
};
let bad = 0;
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  check = null;
  const out = Math.min(composition.durationInFrames - 1, Math.round((f * composition.fps) / 30)); // story frame -> output frame
  await renderStill({ composition, serveUrl, inputProps, frame: out, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale), browserExecutable, chromiumOptions, timeoutInMilliseconds: 180000, onBrowserLog });
  const why = check ? [...new Set(check.faults.map((x) => x.why))] : ["no framing data (not a toon video?)"];
  if (check?.faults.length) bad++;
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s", `${composition.width}x${composition.height}`, why.length ? "FRAMING: " + why.join("; ") : "framing ok");
}
if (bad) console.log(`\n${bad} still(s) break the framing rules (frame.ts RULES): fix the camera or layout, then re-render them.`);
