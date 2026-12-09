// Prints one composition's size, frame rate and length in OUTPUT frames as JSON (the render farm splits on it).
// usage: node scripts/info.mjs <compositionId>
import fs from "node:fs";
import path from "node:path";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { selectComposition } = await import("@remotion/renderer");
const [id] = process.argv.slice(2);
if (!id) { console.error("usage: node scripts/info.mjs <compositionId>"); process.exit(2); }
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.TOON_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const c = await selectComposition({ serveUrl, id, browserExecutable: process.env.CHROME_PATH || null, chromiumOptions: { gl: process.env.TOON_GL || "swiftshader" } });
console.log(JSON.stringify({ id: c.id, width: c.width, height: c.height, fps: c.fps, frames: c.durationInFrames, seconds: c.durationInFrames / c.fps }));
