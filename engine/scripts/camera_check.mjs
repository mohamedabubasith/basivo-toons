// Self-check of the camera kit's framing maths (src/videos/<name>/camera.ts) at 9:16, 16:9 and 1:1: projects each
// shot's subject through a pinhole and asserts the shot sizes, headroom, thirds and smooth tracking.
// usage: node --experimental-strip-types scripts/camera_check.mjs [src/videos/bridge]     (Node 22.6+)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const dir = path.resolve(process.argv[2] || "src/videos/bridge");
const fail = [];
const ok = (c, msg) => { if (!c) fail.push(msg); };
for (const [w, h] of [[1080, 1920], [1920, 1080], [1080, 1080]]) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "camcheck-"));
  fs.writeFileSync(path.join(tmp, "format.ts"), fs.readFileSync(path.join(dir, "format.ts"), "utf8").replace(/export const W = \d+, H = \d+;/, `export const W = ${w}, H = ${h};`));
  fs.writeFileSync(path.join(tmp, "camera.ts"), fs.readFileSync(path.join(dir, "camera.ts"), "utf8").replace('from "./format"', 'from "./format.ts"'));
  const K = await import(path.join(tmp, "camera.ts"));
  const A = w / h, tag = `${w}x${h}`;
  const proj = (c, P) => { // -> [x, y] frame fractions, y down
    const f = norm(sub(c.look, c.pos)), r = norm([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const v = sub(P, c.pos), z = dot(v, f), t = Math.tan((c.fov * Math.PI) / 360);
    return [(1 + dot(v, r) / (z * t * A)) / 2, (1 - dot(v, u) / (z * t)) / 2];
  };
  const S = { at: [0, 0, 0], h: 1.6, face: 0 };
  const top = [0, 1.6, 0], feet = [0, 0, 0];
  for (const [size, want] of [["ews", 0.27], ["ws", 0.42], ["fs", 0.6]]) {
    const c = K.shot(S, size)(0), fh = proj(c, feet)[1] - proj(c, top)[1];
    ok(Math.abs(fh - want) < 0.04, `${tag} ${size}: figure ${fh.toFixed(2)} of the height, want ${want}`);
    ok(proj(c, top)[1] > 0.02 && proj(c, feet)[1] < 0.98, `${tag} ${size}: head or feet outside the frame`);
  }
  for (const size of ["mws", "ms", "mcu", "cu"]) for (const angle of ["eye", "low", "high"]) {
    const c = K.shot(S, size, { angle })(0), yt = proj(c, top)[1], fh = proj(c, feet)[1] - yt;
    ok(yt > 0.01 && yt < 0.2, `${tag} ${size} ${angle}: head top at ${yt.toFixed(2)} (want 0.01-0.2 of the height)`);
    ok(fh <= 2.5, `${tag} ${size} ${angle}: figure ${fh.toFixed(2)} frame heights (closer than head and shoulders)`);
    ok(fh >= 0.85, `${tag} ${size} ${angle}: figure ${fh.toFixed(2)} frame heights (looser than a medium-wide)`);
  }
  // thirds and lead room: facing screen-right -> subject on the left third
  for (const place of ["left", "right"]) {
    const x = proj(K.shot(S, "ms", { place })(0), [0, 1.36, 0])[0];
    ok(Math.abs(x - (place === "left" ? 1 / 3 : 2 / 3)) < 0.03, `${tag} place ${place}: eyes at x ${x.toFixed(2)}`);
  }
  const lc = K.shot({ ...S, face: 90 }, "ms", { side: -60, place: "lead" })(0), lx = proj(lc, [0, 1.36, 0])[0];
  const ahead = proj(lc, [1, 1.36, 0])[0];
  ok((ahead > lx) === (lx < 0.5), `${tag} lead: subject at x ${lx.toFixed(2)} but it looks toward x ${ahead.toFixed(2)}`);
  // two-shot: both inside, on opposite halves; the side flag swaps them
  const a = { at: [-0.6, 0, 0], h: 1.6 }, b = { at: [0.6, 0, 0], h: 1.6 };
  for (const side of [1, -1]) {
    const c = K.two(a, b, "mws", { side })(0), xa = proj(c, [-0.6, 1.36, 0])[0], xb = proj(c, [0.6, 1.36, 0])[0];
    ok(Math.min(xa, xb) > 0.08 && Math.max(xa, xb) < 0.92 && (xa - 0.5) * (xb - 0.5) < 0, `${tag} two side ${side}: eyes at x ${xa.toFixed(2)}, ${xb.toFixed(2)}`);
    ok(proj(c, [0, 1.6, 0])[1] > 0.01, `${tag} two side ${side}: heads cut at the top`);
  }
  // over the shoulder: the far character on the third away from the shoulder, head inside
  const o = K.ots({ at: [0, 0, 0], h: 1.6 }, { at: [0, 0, 2.5], h: 1.6 }, "mcu")(0), ox = proj(o, [0, 1.36, 2.5]);
  ok(ox[0] > 0.5 && ox[0] < 0.8 && proj(o, [0, 1.6, 2.5])[1] > 0.01, `${tag} ots: far eyes at ${ox.map((v) => v.toFixed(2))}`);
  // tracking a walker: no jumps (max per-frame camera step < 3x the walker's step), subject stays in frame
  const walk = { at: (f) => [0.045 * f, 0, 0], h: 1.6 };
  let prev = null, worst = 0;
  for (let f = 0; f < 120; f += 0.5) {
    const c = K.track(walk, "fs", { heading: 90, side: -90 })(f);
    if (prev) worst = Math.max(worst, Math.hypot(...sub(c.pos, prev.pos)) / 0.0225);
    const x = proj(c, [0.045 * f, 1.36, 0])[0];
    ok(x > 0.1 && x < 0.9, `${tag} track f${f}: walker at x ${x.toFixed(2)}`);
    prev = c;
  }
  ok(worst < 3, `${tag} track: camera step ${worst.toFixed(2)}x the walker's`);
  fs.rmSync(tmp, { recursive: true, force: true });
}
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function norm(a) { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
if (fail.length) { console.log(fail.slice(0, 40).join("\n")); console.log(`${fail.length} check(s) failed`); process.exit(1); }
console.log("camera kit ok (9:16, 16:9, 1:1)");
