// Framing check for the video's own frame size (W x H in Bridge.tsx, set by `toon.py new --size`).
// measure() projects every character card on screen (its drawn, opaque part, not the empty card) and faults()
// judges one frame against the owner's rules. `toon.py framing` runs it on EVERY frame and `toon.py render` refuses
// to start while anything fails; `toon.py stills` prints the same check (plus text) for each still.
import * as THREE from "three";
import type { Actor } from "./cast";

/** the rules, as fractions of the frame (so they hold for 9:16, 16:9, 1:1, 4:5 ...) */
export const RULES = {
  heroMin: 0.25, // the biggest character must stand at least 25 % of the frame height (no tiny-dot wide shots)
  heroGood: 0.4, // 40-60 % is the target for a full figure; 25-40 % only warns
  tightMax: 2.5, // a figure taller than 2.5 frame heights = closer than head and shoulders
  pad: 0.01, // a head must sit at least 1 % inside every frame edge
  safe: 0.1, // text inside the central 80 % (10 % margin on every side)
  inner: 0.15, // head checks apply to characters whose body centre is 15-85 % across the frame
  headPart: 0.28, // top 28 % of a figure = head (and hat)
  /** frames a fault may last before it fails (whip pans and snap zooms pass through bad framing for a moment) */
  tol: { empty: 30, tiny: 15, tight: 6, cut: 6, text: 0 } as Record<Fault, number>,
};

export type Fault = "empty" | "tiny" | "tight" | "cut" | "text";
type Box = [number, number, number, number]; // x0, y0, x1, y1 as fractions of the frame, y down
export type Fig = { box: Box; head: Box; h: number };

type Bounds = [number, number, number, number, number, number]; // figure x0, y0, x1, y1 + the head band's x0, x1
const opaque = new Map<string, Bounds>(); // texture key -> opaque bounds in texture fractions (y down)
let probe: HTMLCanvasElement | null = null;
const bounds = (key: string, img: CanvasImageSource): Bounds => {
  let b = opaque.get(key);
  if (b) return b;
  probe ??= Object.assign(document.createElement("canvas"), { width: 48, height: 80 });
  const g = probe.getContext("2d", { willReadFrequently: true })!;
  g.clearRect(0, 0, 48, 80);
  g.drawImage(img, 0, 0, 48, 80);
  const d = g.getImageData(0, 0, 48, 80).data;
  let x0 = 48, y0 = 80, x1 = -1, y1 = -1;
  for (let y = 0; y < 80; y++) for (let x = 0; x < 48; x++) if (d[(y * 48 + x) * 4 + 3] > 32) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  // the head's own width: arms, rifles and props stick out further than the head
  let h0 = 48, h1 = -1;
  for (let y = y0; y <= y0 + RULES.headPart * (y1 - y0); y++) for (let x = 0; x < 48; x++) if (d[(y * 48 + x) * 4 + 3] > 32) {
    h0 = Math.min(h0, x); h1 = Math.max(h1, x);
  }
  b = x1 < 0 ? [0, 0, 1, 1, 0, 1] : [x0 / 48, y0 / 80, (x1 + 1) / 48, (y1 + 1) / 80, h0 / 48, (h1 + 1) / 48];
  opaque.set(key, b);
  return b;
};

const v = new THREE.Vector3();
/** screen boxes of every visible character card under root, for camera cam (its aspect = the frame's) */
export const measure = (root: THREE.Object3D, cam: THREE.Camera): Fig[] => {
  root.updateMatrixWorld();
  cam.updateMatrixWorld();
  const out: Fig[] = [];
  for (const o of root.children) {
    const m = o as THREE.Mesh, a = m.userData.actor as Actor | undefined;
    if (!a || !m.visible || !a.r?.tex || m.userData.prop) continue; // props (Place.prop) are not characters
    const gb = m.geometry.boundingBox ?? (m.geometry.computeBoundingBox(), m.geometry.boundingBox!);
    const [u0, t0, u1, t1, hu0, hu1] = bounds(a.r.key, a.r.tex.image as CanvasImageSource);
    const X = (u: number) => gb.min.x + u * (gb.max.x - gb.min.x), Y = (t: number) => gb.max.y - t * (gb.max.y - gb.min.y);
    const proj = (ua: number, ub: number, ta: number, tb: number): Box | null => {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const u of [ua, ub]) for (const t of [ta, tb]) {
        // a corner at or behind the lens projects to nonsense: that card brushes the camera, skip it
        if (v.set(X(u), Y(t), 0).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse).z > -0.2) return null;
        v.set(X(u), Y(t), 0).applyMatrix4(m.matrixWorld).project(cam);
        const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return [x0, y0, x1, y1];
    };
    const box = proj(u0, u1, t0, t1), head = proj(hu0, hu1, t0, t0 + RULES.headPart * (t1 - t0));
    if (box && head) out.push({ box, head, h: box[3] - box[1] });
  }
  return out;
};

const pct = (x: number) => `${Math.round(x * 100)} %`;
export const onScreen = (b: Box) => b[2] > 0 && b[0] < 1 && b[3] > 0 && b[1] < 1;
const cutEdge = (b: Box, p: number) => (b[1] < p ? "top" : b[3] > 1 - p ? "bottom" : b[0] < p ? "left" : b[2] > 1 - p ? "right" : "");

/** one frame's faults. texts = text line boxes (fractions of the frame), when the DOM was measured */
export const faults = (figs: Fig[], texts: Box[] = []): { f: Fault; why: string }[] => {
  const out: { f: Fault; why: string }[] = [];
  for (const t of texts) {
    const e = cutEdge(t, RULES.safe);
    if (e) out.push({ f: "text", why: `text outside the 80 % safe area (${e} edge)` });
  }
  const seen = figs.filter((g) => onScreen(g.box));
  if (!seen.length) return [...out, { f: "empty", why: "no character on screen" }];
  // the hero is the biggest character whose body centre is across the frame, not a card brushing past the edge
  const mid = seen.filter((g) => (g.box[0] + g.box[2]) / 2 >= 0 && (g.box[0] + g.box[2]) / 2 <= 1);
  const hero = (mid.length ? mid : seen).reduce((a, b) => (b.h > a.h ? b : a));
  if (hero.h < RULES.heroMin) out.push({ f: "tiny", why: `biggest character only ${pct(hero.h)} of the frame height (min ${pct(RULES.heroMin)})` });
  if (hero.h > RULES.tightMax) out.push({ f: "tight", why: `closer than head and shoulders (figure ${hero.h.toFixed(1)} x the frame height, max ${RULES.tightMax})` });
  for (const g of seen) {
    // characters placed in the frame (body centre in the middle 70 %); extras at the side edges and people walking
    // in or out may be cut, like any film
    const cx = (g.box[0] + g.box[2]) / 2;
    if (g.h < RULES.heroMin || g.h > RULES.tightMax || cx < RULES.inner || cx > 1 - RULES.inner || !onScreen(g.head)) continue;
    const e = cutEdge(g.head, RULES.pad);
    if (e) { out.push({ f: "cut", why: `a ${pct(g.h)} character's head is cut by the ${e} edge` }); break; }
  }
  return out;
};

/** film-grammar warnings (they never block a render): dead space over the head in a close shot, and a frame edge
 *  that cuts the hero at the feet or ankles (show the feet, or cut at the knees or waist) */
export const notes = (figs: Fig[]): string[] => {
  const seen = figs.filter((g) => onScreen(g.box));
  if (!seen.length) return [];
  const hero = seen.reduce((a, b) => (b.h > a.h ? b : a)), out: string[] = [];
  if (hero.h >= 0.9 && hero.box[1] > 0.18) out.push(`too much headroom: the head starts ${pct(hero.box[1])} down in a close shot (eyes belong near the upper third)`);
  const below = hero.box[3] - 1;
  if (below > 0 && below < 0.06 * hero.h) out.push("the frame edge cuts the hero at the feet or ankles (show the feet, or cut at the knees)");
  return out;
};

/** text line boxes inside el, as fractions of el's box */
export const textBoxes = (el: Element): Box[] => {
  const r = el.getBoundingClientRect(), out: Box[] = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent?.trim()) continue;
    const st = getComputedStyle(n.parentElement!);
    if (st.visibility === "hidden" || Number(st.opacity) === 0) continue;
    range.selectNodeContents(n);
    for (const q of Array.from(range.getClientRects())) {
      if (q.width < 1 || q.height < 1) continue;
      out.push([(q.left - r.left) / r.width, (q.top - r.top) / r.height, (q.right - r.left) / r.width, (q.bottom - r.top) / r.height]);
    }
  }
  return out;
};

/** runs of the same fault across frames: longer than its tolerance = fail. 25-40 % heroes for over 1 s = warn */
export const judge = (perFrame: { f: number; shot: number; faults: { f: Fault; why: string }[]; hero: number; notes?: string[] }[]) => {
  const fails: { fault: Fault; a: number; b: number; shot: number; why: string }[] = [];
  const open = new Map<Fault, { a: number; b: number; shot: number; why: string }>();
  const close = (k: Fault) => {
    const r = open.get(k)!;
    if (r.b - r.a + 1 > RULES.tol[k]) fails.push({ fault: k, ...r });
    open.delete(k);
  };
  let small = 0;
  const warns: string[] = [], runs = new Map<string, number>();
  for (const p of perFrame) {
    // a film-grammar note held for over 1 s = one warning
    for (const k of [...runs.keys()]) if (!p.notes?.includes(k)) runs.delete(k);
    for (const n of p.notes ?? []) { const r = (runs.get(n) ?? 0) + 1; runs.set(n, r); if (r === 31) warns.push(`frame ${p.f - 30}+ (shot ${p.shot}): ${n}`); }
    const now = new Set(p.faults.map((x) => x.f));
    for (const k of [...open.keys()]) if (!now.has(k)) close(k);
    for (const x of p.faults) {
      const r = open.get(x.f);
      if (r) r.b = p.f; else open.set(x.f, { a: p.f, b: p.f, shot: p.shot, why: x.why });
    }
    small = p.hero >= RULES.heroMin && p.hero < RULES.heroGood ? small + 1 : 0;
    if (small === 31) warns.push(`frame ${p.f - 30}+ (shot ${p.shot}): biggest character ${pct(p.hero)} of the height for over 1 s (target 40-60 %)`);
  }
  for (const k of [...open.keys()]) close(k);
  return { fails, warns };
};
