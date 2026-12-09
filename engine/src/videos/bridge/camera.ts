// Film-grammar camera kit. Name the shot the way a director would ("medium shot of Kathir, low angle, track left,
// pull focus to Paati") and the kit computes where the camera stands, where it looks and which lens it uses, for
// this video's own frame size (format.ts W x H, any aspect). Every function is pure: f = STORY frame (30 per s,
// fractional at 60 fps), so the same shot renders identically on any machine and any shard.
//
//   import { shot, two, ots, insert, track, arc, push, seq, eyes, rack, blur } from "./camera";
//   const KATHIR = { at: (f) => kathirPos(f), h: 1.25, face: 180 };
//   CAMS[3] = [{ f: 300, s: push(shot(KATHIR, "ms", { side: 30, place: "lead" }), 300) }];
//
// Units: metres, degrees. Subject.at = the character's FEET (ground point); h = its drawn height (feet to top of
// head or hat; this engine's cards: (975 - top of head/hat in design units) x 0.00216 x the cast scale, about 1.6-2.1);
// eye = eye height as a fraction of h (default 0.85; ~0.7 under a tall hat); face = the way it looks/walks as a
// compass yaw (0 = toward +z, 90 = toward +x).
// side = where the camera stands around the subject, from its face: 0 = straight in front, +-45 = three-quarter,
// +-90 = profile, 180 = behind. Positive side swings toward the character's LEFT hand.
import { W, H } from "./format";

export type V3 = [number, number, number];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type Shot = (f: number) => Cam;
export type Point = (f: number) => V3;
export type Subject = { at: V3 | Point; h?: number; face?: number; eye?: number };

/** shot sizes. Full-figure sizes give the figure's share of the frame height and where the feet sit; cut sizes give
 *  where the frame's bottom edge crosses the body (fraction of h from the feet). The house rules (frame.ts) forbid
 *  anything tighter than head and shoulders, so "cu" is the tightest size on a character; use insert() for details. */
export type Size = "ews" | "ws" | "fs" | "mws" | "ms" | "mcu" | "cu";
const SIZE: Record<Size, { full?: number; feet?: number; cut?: number; fov: number; blur: number }> = {
  ews: { full: 0.27, feet: 0.2, fov: 55, blur: 0 }, // extreme wide / establishing: place + person, 27 % of the height
  ws: { full: 0.42, feet: 0.16, fov: 50, blur: 0 }, // wide: whole body with plenty of set
  fs: { full: 0.6, feet: 0.1, fov: 45, blur: 5 }, // full shot: head to toe, a little floor
  mws: { cut: 0.28, fov: 40, blur: 8 }, // medium wide (cowboy): knees up
  ms: { cut: 0.44, fov: 38, blur: 11 }, // medium: waist up
  mcu: { cut: 0.54, fov: 34, blur: 13 }, // medium close-up: chest up
  cu: { cut: 0.6, fov: 30, blur: 15 }, // close-up: head and shoulders (longer lens, flatters the face)
};
/** eye height as a fraction of the drawn height (big cartoon heads: the head is the top ~28 %) */
export const EYE = 0.85;
export type Angle = "eye" | "low" | "worm" | "high" | "bird";
/** camera elevation above (+) or below (-) the look point */
const ELEV: Record<Angle, number> = { eye: 0, low: -16, worm: -35, high: 26, bird: 68 };
export type FrameOpts = {
  side?: number; angle?: Angle; fov?: number; roll?: number;
  /** horizontal placement: thirds, or "lead" = leave room in front of where the subject looks/moves */
  place?: "center" | "left" | "right" | "lead";
};

// ---------------------------------------------------------------- maths
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** symmetric smootherstep: the house ease for every glide */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const tanH = (fov: number) => Math.tan(rad(fov) / 2);
const aspect = () => W / H;
/** where a subject's feet are at story frame f */
export const at = (s: Subject, f: number): V3 => (typeof s.at === "function" ? s.at(f) : s.at);
const hOf = (s: Subject) => s.h ?? 2.0;
const eyeOf = (s: Subject) => s.eye ?? EYE;
/** yaw (deg) -> horizontal unit vector */
const dirOf = (yaw: number): V3 => [Math.sin(rad(yaw)), 0, Math.cos(rad(yaw))];
/** camera right vector for a view from pos to look */
const rightOf = (pos: V3, look: V3): V3 => { const d = norm(sub(look, pos)); return norm([-d[2], 0, d[0]]); };

/** vertical world span (m) the frame covers at the subject, and the look point's height above the feet */
const span = (size: Size, h: number, eye = EYE) => {
  const z = SIZE[size];
  if (z.full) { const Hs = h / z.full; return { Hs, cy: Hs / 2 - z.feet! * Hs }; }
  // tight sizes: frame bottom on the cut line; eyes near the upper third, but never less room than the whole head
  const Hs = Math.max((eye - z.cut!) * 1.5, (1 - z.cut!) * 1.08) * h;
  return { Hs, cy: z.cut! * h + Hs / 2 };
};

/** place the camera: d metres from look, at azimuth yaw (deg, from look toward the camera) and elevation el (deg) */
const orbit = (look: V3, d: number, yaw: number, el: number, floor: number): V3 => {
  const c = Math.cos(rad(el));
  const p: V3 = [look[0] + d * c * Math.sin(rad(yaw)), look[1] + d * Math.sin(rad(el)), look[2] + d * c * Math.cos(rad(yaw))];
  p[1] = Math.max(p[1], floor + 0.12); // never under the ground
  return p;
};

/** shift the frame so the subject sits on a third: k = -1 subject on the left third, +1 on the right third */
const third = (c: Cam, Hs: number, k: number): Cam => {
  if (!k) return c;
  const r = mul(rightOf(c.pos, c.look), (-k * Hs * aspect()) / 6);
  return { ...c, pos: add(c.pos, r), look: add(c.look, r) };
};
/** which third gives look room: the subject sits on the side away from where it faces on screen */
const leadSide = (c: Cam, yaw: number) => (dirOf(yaw)[0] * rightOf(c.pos, c.look)[0] + dirOf(yaw)[2] * rightOf(c.pos, c.look)[2] > 0 ? -1 : 1);

// ---------------------------------------------------------------- shots (subject framings)
/** frame one character at a shot size. Pure: works for a moving subject (the camera rides with it rigidly; use
 *  track() for a smoothed follow with lead room). */
export const shot = (s: Subject, size: Size, o: FrameOpts = {}): Shot => (f) => {
  const p = at(s, f), h = hOf(s), fov = o.fov ?? SIZE[size].fov, angle = o.angle ?? "eye", sp = span(size, h, eyeOf(s));
  // looking up at a tight shot stretches the body toward the lens: frame 15 % looser (top edge kept)
  const k = SIZE[size].cut && (angle === "low" || angle === "worm") ? 1.15 : 1, Hs = sp.Hs * k, cy = sp.cy + (sp.Hs - Hs) / 2;
  const d = Hs / (2 * tanH(fov)), look: V3 = [p[0], p[1] + cy, p[2]];
  const yaw = (s.face ?? 0) + (o.side ?? 0);
  // close to a figure a steep angle stretches it toward the lens: tight sizes use 60 % of the elevation
  const pos = orbit(look, d, yaw, ELEV[angle] * (SIZE[size].cut ? 0.6 : 1), p[1]);
  if (angle === "eye") pos[1] = Math.max(pos[1], p[1] + Math.min(eyeOf(s) * h, cy + 0.15 * Hs)); // lens at eye height (lower for tight shots)
  const c: Cam = { pos, look, fov, roll: rad(o.roll ?? 0) };
  const pl = o.place ?? "center";
  return third(c, Hs, pl === "left" ? -1 : pl === "right" ? 1 : pl === "lead" ? leadSide(c, s.face ?? 0) : 0);
};

/** two-shot: both characters in one frame, camera on ONE side of the line between them (180-degree rule).
 *  side = 1 or -1 picks the side; keep it the same for every shot of this conversation. In 9:16, stage the two
 *  within ~1.2 m of each other (or one nearer the lens) or the frame has to go wide. */
export const two = (a: Subject, b: Subject, size: Size = "mws", o: { side?: 1 | -1; angle?: Angle; fov?: number; roll?: number; turn?: number } = {}): Shot => (f) => {
  const pa = at(a, f), pb = at(b, f), h = Math.max(hOf(a), hOf(b)), fov = o.fov ?? SIZE[size].fov;
  const mid = lerp3(pa, pb, 0.5), ab = sub(pb, pa), sep = Math.hypot(ab[0], ab[2]);
  const { Hs, cy } = span(size, h);
  const needW = (sep + 0.7 * h) * 1.15; // both bodies plus a margin
  const Hfit = Math.max(Hs, needW / aspect());
  // a wider frame keeps the headroom: anchor the frame's top, let the bottom drop
  const d = Hfit / (2 * tanH(fov)), look: V3 = [mid[0], Math.min(pa[1], pb[1]) + cy + Hs / 2 - Hfit / 2, mid[2]];
  // perpendicular to the line, on the chosen side; `turn` swings off the perpendicular (deg) for depth staging
  const yaw = deg(Math.atan2(-ab[2], ab[0])) + (o.side === -1 ? 180 : 0) + (o.turn ?? 0);
  const angle = o.angle ?? "eye", pos = orbit(look, d, yaw, ELEV[angle], Math.min(pa[1], pb[1]));
  if (angle === "eye") pos[1] = Math.max(pos[1], Math.min(pa[1], pb[1]) + EYE * h * 0.95);
  return { pos, look, fov, roll: rad(o.roll ?? 0) };
};

/** over-the-shoulder: the lens sits just behind `from`'s shoulder looking at `to`, framed at `size`. `from` shows as a
 *  soft edge of the frame (lens blur). shoulder = 1 right shoulder, -1 left. Works best when the camera is at least
 *  60 deg off `from`'s face (characters are flat cards). */
export const ots = (from: Subject, to: Subject, size: Size = "mcu", o: { shoulder?: 1 | -1; roll?: number } = {}): Shot => (f) => {
  const pf = at(from, f), pt = at(to, f), hf = hOf(from), ht = hOf(to), s = o.shoulder ?? 1;
  const dir = norm([pt[0] - pf[0], 0, pt[2] - pf[2]]), right: V3 = [-dir[2], 0, dir[0]];
  const pos = add(add(pf, mul(dir, -0.6)), add(mul(right, s * 0.38 * hf), [0, 0.86 * hf, 0]));
  const { Hs, cy } = span(size, ht, eyeOf(to));
  const look: V3 = [pt[0], pt[1] + cy, pt[2]];
  const d = len(sub(look, pos)), fov = Math.max(18, Math.min(60, deg(2 * Math.atan(Hs / (2 * d)))));
  // `to` on the third away from the shoulder we look over
  return third({ pos, look, fov, roll: rad(o.roll ?? 0) }, Hs, s);
};

/** point of view: through `of`'s eyes toward a point (a character's eyes(), a prop). */
export const pov = (of: Subject, target: Point, o: { fov?: number; roll?: number } = {}): Shot => (f) => {
  const p = at(of, f);
  return { pos: [p[0], p[1] + eyeOf(of) * hOf(of), p[2]], look: target(f), fov: o.fov ?? 50, roll: rad(o.roll ?? 0) };
};

/** insert / detail: a prop or hand, `size` metres tall in the frame (an onion 0.3, a door knocker 0.4, a letter 0.5) */
export const insert = (point: Point | V3, size: number, o: { yaw?: number; elev?: number; fov?: number; roll?: number } = {}): Shot => (f) => {
  const p = typeof point === "function" ? point(f) : point, fov = o.fov ?? 35;
  const d = size / (2 * tanH(fov));
  return { pos: orbit(p, d, o.yaw ?? 0, o.elev ?? 20, -1e9), look: p, fov, roll: rad(o.roll ?? 0) };
};

/** establishing / aerial: a place `radius` metres across, seen from yaw/elev. Keep it to about a second unless a
 *  character is in it (frame.ts fails frames without a 25 % character after 1 s). */
export const establish = (center: V3, radius: number, o: { yaw?: number; elev?: number; fov?: number } = {}): Shot => () => {
  const fov = o.fov ?? 50, d = (2.2 * radius) / (2 * tanH(fov) * Math.min(1, aspect()));
  return { pos: orbit(center, d, o.yaw ?? 0, o.elev ?? 30, -1e9), look: center, fov, roll: 0 };
};

// ---------------------------------------------------------------- moves (wrap a shot)
/** slow push-in toward the look point: pct % closer per story frame from f0 (0.15-0.35 calm, 0.6 on a punch word) */
export const push = (sh: Shot, f0: number, pct = 0.25): Shot => (f) => {
  const c = sh(f), k = Math.exp((-pct / 100) * Math.max(0, f - f0));
  return { ...c, pos: add(c.look, mul(sub(c.pos, c.look), k)) };
};
/** pull-out (reveal): the reverse of push */
export const pull = (sh: Shot, f0: number, pct = 0.25): Shot => (f) => {
  const c = sh(f), k = Math.exp((pct / 100) * Math.max(0, f - f0));
  return { ...c, pos: add(c.look, mul(sub(c.pos, c.look), k)) };
};
/** zoom (lens only, camera fixed): pct % tighter per frame. Use next to walls where a dolly would hit them. */
export const zoom = (sh: Shot, f0: number, pct = 0.25): Shot => (f) => {
  const c = sh(f), k = Math.exp((-pct / 100) * Math.max(0, f - f0));
  return { ...c, fov: deg(2 * Math.atan(tanH(c.fov) * k)) };
};
/** dolly zoom ("vertigo"): the camera travels back by factor k over dur frames while the lens zooms so the subject
 *  keeps its size and the background stretches. k > 1 = pull back + zoom in (dread); k < 1 = the opposite. */
export const vertigo = (sh: Shot, f0: number, dur: number, k = 1.8): Shot => (f) => {
  const c = sh(f), m = lerp(1, k, glide((f - f0) / dur)), d = sub(c.pos, c.look);
  return { ...c, pos: add(c.look, mul(d, m)), fov: deg(2 * Math.atan(tanH(c.fov) / m)) };
};

/** tracking shot: the camera follows a moving subject smoothly (it lags `lag` frames like a real dolly) and leaves
 *  room in front of the motion. heading = the direction of travel (deg); side 90 = trucking alongside, 0 = leading
 *  (camera backs away ahead of it), 180 = following behind, 135 = over the shoulder from behind. */
export const track = (s: Subject, size: Size, o: FrameOpts & { heading?: number; lag?: number } = {}): Shot => (f) => {
  const lag = o.lag ?? 6;
  let wsum = 0, acc: V3 = [0, 0, 0];
  for (let i = 0; i <= lag; i++) { const w = lag + 1 - i; acc = add(acc, mul(at(s, f - i), w)); wsum += w; }
  const ps = mul(acc, 1 / wsum), heading = o.heading ?? s.face ?? 0;
  const v = sub(at(s, f), at(s, f - 4)), speed = Math.hypot(v[0], v[2]) / 4; // m per story frame
  const c = shot({ at: ps, h: s.h, eye: s.eye, face: heading }, size, { ...o, place: "center" })(f);
  // lead room: shift the frame ahead along the heading, eased in by speed (none when standing still)
  const { Hs } = span(size, hOf(s), eyeOf(s)), lead = mul(dirOf(heading), (clamp01(speed / 0.03) * Hs * aspect()) / 6);
  return { ...c, pos: add(c.pos, lead), look: add(c.look, lead) };
};

/** arc: orbit round the subject from side a to side b (deg) between f0 and f0 + dur at a safe radius (never through
 *  the face, unlike a straight blend between two far cameras) */
export const arc = (s: Subject, size: Size, a: number, b: number, f0: number, dur: number, o: FrameOpts = {}): Shot => (f) =>
  shot(s, size, { ...o, side: lerp(a, b, glide((f - f0) / dur)) })(f);

/** crane: rise/fall from shot a to shot b over a curved path `lift` metres above the straight line */
export const crane = (a: Shot, b: Shot, f0: number, dur: number, lift = 2): Shot => (f) => {
  const ca = a(f), cb = b(f), u = glide((f - f0) / dur), mid = add(lerp3(ca.pos, cb.pos, 0.5), [0, lift, 0]);
  const r = 1 - u, pos: V3 = [0, 1, 2].map((i) => r * r * ca.pos[i] + 2 * r * u * mid[i] + u * u * cb.pos[i]) as V3;
  return { pos, look: lerp3(ca.look, cb.look, u), fov: lerp(ca.fov, cb.fov, u), roll: lerp(ca.roll, cb.roll, u) };
};

/** move: a plain dolly/pan glide from shot a to shot b (smootherstep, 18-40 frames reads as film) */
export const move = (a: Shot, b: Shot, f0: number, dur = 24): Shot => (f) => blend(a(f), b(f), glide((f - f0) / dur));

/** whip pan: the view direction sweeps from a to b in `dur` frames (4-8) with a hard ease; cut on its middle frame
 *  if you want a whip-pan transition between places */
export const whip = (a: Shot, b: Shot, f0: number, dur = 6): Shot => (f) => {
  const ca = a(f), cb = b(f), u = clamp01((f - f0) / dur), k = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
  const da = norm(sub(ca.look, ca.pos)), db = norm(sub(cb.look, cb.pos));
  const ya = Math.atan2(da[0], da[2]); let yb = Math.atan2(db[0], db[2]);
  while (yb - ya > Math.PI) yb -= 2 * Math.PI; while (yb - ya < -Math.PI) yb += 2 * Math.PI;
  const y = lerp(ya, yb, k), p = lerp(Math.asin(da[1]), Math.asin(db[1]), k), pos = lerp3(ca.pos, cb.pos, k);
  const dist = lerp(len(sub(ca.look, ca.pos)), len(sub(cb.look, cb.pos)), k);
  return { pos, look: add(pos, mul([Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)], dist)), fov: lerp(ca.fov, cb.fov, k), roll: lerp(ca.roll, cb.roll, k) };
};

/** impact shake: per event [storyFrame, strength], the image jolts, flips direction every frame and dies in `decay` frames */
export const shake = (sh: Shot, events: [number, number][], decay = 7): Shot => (f) => {
  const c = sh(f);
  let a = 0;
  for (const [f0, g] of events) { const n = Math.floor(f - f0 + 1e-6); if (n >= 0 && n < decay) a += g * (n % 2 ? -1 : 1) * (1 - n / decay) ** 1.5; }
  if (!a) return c;
  const m = (3 / 640) * tanH(c.fov) * len(sub(c.look, c.pos)) * a, r = rightOf(c.pos, c.look);
  return { ...c, look: add(c.look, [r[0] * m, 0.6 * m, r[2] * m]), roll: c.roll + a * 0.004 };
};
/** hand-held: a slow, deterministic breathing drift (tension, POV, horror). amp 1 = subtle; never on calm beats */
export const handheld = (sh: Shot, amp = 1): Shot => (f) => {
  const c = sh(f), t = f / 30, m = 0.0025 * amp * tanH(c.fov) * len(sub(c.look, c.pos)), r = rightOf(c.pos, c.look);
  const x = Math.sin(t * 1.3) + 0.5 * Math.sin(t * 2.9 + 1), y = Math.sin(t * 1.7 + 2) + 0.4 * Math.sin(t * 3.7);
  return { ...c, look: add(c.look, [r[0] * x * m, y * m, r[2] * x * m]), roll: c.roll + rad(0.35 * amp * Math.sin(t * 0.9 + 0.5)) };
};
/** dutch angle: tilt the horizon (deg; 4-8 unease, 10-15 horror beats) */
export const dutch = (sh: Shot, d = 8): Shot => (f) => { const c = sh(f); return { ...c, roll: c.roll + rad(d) }; };

// ---------------------------------------------------------------- timeline
export const blend = (a: Cam, b: Cam, k: number): Cam => ({ pos: lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k) });
/** a shot's camera timeline: keys in story frames. cut = a hard cut on f; otherwise the camera glides from where it
 *  is to the new framing over dur frames (default 24). */
export type Key = { f: number; s: Shot; cut?: boolean; dur?: number };
export const seq = (keys: Key[]): Shot => (f) => {
  let cur = keys[0].s(f);
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? k.s(f) : blend(cur, k.s(f), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};

// ---------------------------------------------------------------- focus (DOF table in story.ts)
/** the point to focus on: a subject's eyes */
export const eyes = (s: Subject): Point => (f) => { const p = at(s, f); return [p[0], p[1] + eyeOf(s) * hOf(s), p[2]]; };
/** focus pull from a to b over dur frames starting at f0 (the eye follows the sharp area: pull on the line, not before) */
export const rack = (a: Point, b: Point, f0: number, dur = 18): Point => (f) => lerp3(a(f), b(f), glide((f - f0) / dur));
/** default lens blur (DOF table cInf, px at 1080x1920) for a shot size: wides sharp, close-ups soft backgrounds */
export const blur = (size: Size) => SIZE[size].blur;
