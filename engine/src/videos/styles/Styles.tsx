// Art-style test scene: one village street (Kenney CC0 kits), two Kenney Mini Characters (CC0, 32 animations each),
// the same 4 s shot drawn in four looks: "cartoon3d" (animated-movie 3D), "lowpoly" (flat-shaded game look),
// "clay" (stop-motion clay: lumpy surfaces, 12 fps holds) and "paper" (paper cut-out: flat two-tone colour,
// paper fibre texture, 12 fps holds). Models: `toon.py assets <project> --theme styles`.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { Effect, BlendFunction, ToneMappingEffect, ToneMappingMode, VignetteEffect, TiltShiftEffect, HueSaturationEffect } from "postprocessing";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

export type ArtStyle = "cartoon3d" | "lowpoly" | "clay" | "paper";
export const W = 1080, H = 1920, FPS = 30, FRAMES = 120;

// ---------------- assets ----------------
const DIR = "themes/styles/";
const PROPS = ["tree_oak", "tree_default", "tree_fat", "plant_bushLarge", "plant_bush", "flower_redA", "flower_yellowA", "fence_simple",
  "stall-red", "stall-green", "cart", "lantern", "path_stone", "rock_largeA", "windmill"];
const PEOPLE = ["character-male-a", "character-female-b"];
type Kit = Record<string, THREE.Group & { animations?: THREE.AnimationClip[] }>;
let kitP: Promise<Kit> | null = null;
const loadKit = () => {
  if (!kitP) {
    const L = new GLTFLoader();
    kitP = Promise.all([...PROPS, ...PEOPLE].map((n) => L.loadAsync(staticFile(DIR + n + ".glb"))
      .then((g) => { (g.scene as any).animations = g.animations; return [n, g.scene] as const; })
      .catch(() => [n, null] as const)))
      .then((l) => Object.fromEntries(l.filter((e) => e[1])) as Kit);
  }
  return kitP;
};

// ---------------- looks ----------------
type Look = {
  sky: [string, string]; fog: [string, number, number]; key: [string, number]; fill: [string, number]; hemi: [string, string, number];
  step: number; // hold each pose for `step` frames (1 = smooth, 2.5 = 12 fps at 30)
  exposure: number; vignette: number;
  sat: number; tilt: number; // saturation offset (-1..1); miniature blur strength (0 = off)
};
const LOOKS: Record<ArtStyle, Look> = {
  cartoon3d: { sky: ["#8ec9ff", "#e9f5ff"], fog: ["#dceeff", 30, 120], key: ["#fff1dc", 3.2], fill: ["#a9c8ff", 0.8], hemi: ["#dff0ff", "#a08a6a", 1.1], step: 1, exposure: 1.05, vignette: 0.35, sat: 0.18, tilt: 0 },
  lowpoly: { sky: ["#ffb7a1", "#ffe8c7"], fog: ["#ffe2c4", 25, 90], key: ["#fff4e0", 2.6], fill: ["#ffc6b0", 0.5], hemi: ["#fff0e0", "#8a7aa8", 1.3], step: 1, exposure: 1.0, vignette: 0.2, sat: 0.1, tilt: 0 },
  clay: { sky: ["#c9d9e8", "#f2ece2"], fog: ["#ece4d8", 20, 70], key: ["#ffe9d0", 2.4], fill: ["#d8e4ff", 0.9], hemi: ["#fff6ea", "#7a6a5a", 0.9], step: 2.5, exposure: 1.0, vignette: 0.45, sat: -0.05, tilt: 1.0 },
  paper: { sky: ["#bfe3ef", "#f6f0e1"], fog: ["#efe8d6", 30, 110], key: ["#fffaf0", 2.2], fill: ["#ffffff", 0.0], hemi: ["#ffffff", "#b8ad96", 1.4], step: 2.5, exposure: 1.0, vignette: 0.25, sat: -0.12, tilt: 0 },
};

/** per-style surface: swaps every mesh's material once, keeping its colour map */
function restyle(root: THREE.Object3D, style: ArtStyle) {
  const grad = (n: number) => {
    const d = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const v = Math.round(255 * (0.35 + 0.65 * i / (n - 1))); d.set([v, v, v, 255], i * 4); }
    const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
  };
  const g3 = grad(3), g2 = grad(2);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    const src = m.material as THREE.MeshStandardMaterial;
    const base = { map: src.map ?? null, color: src.color?.clone() ?? new THREE.Color("#ffffff") };
    if (style === "cartoon3d") m.material = new THREE.MeshToonMaterial({ ...base, gradientMap: g3 });
    else if (style === "lowpoly") m.material = new THREE.MeshLambertMaterial({ ...base, flatShading: true });
    else if (style === "paper") m.material = new THREE.MeshToonMaterial({ ...base, gradientMap: g2 });
    else m.material = clayMat(base.map, base.color);
  });
}

/** clay: matte, soft sheen, lumpy thumb-pressed normals (3D value noise in object space) */
function clayMat(map: THREE.Texture | null, color: THREE.Color) {
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.82, metalness: 0 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOP = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vOP;
float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
float lump(vec3 p){ return vn(p*7.0)*0.6 + vn(p*19.0)*0.3 + vn(p*45.0)*0.1; }`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{ float e = 0.02; vec3 p = vOP;
  vec3 g = vec3(lump(p+vec3(e,0,0))-lump(p-vec3(e,0,0)), lump(p+vec3(0,e,0))-lump(p-vec3(0,e,0)), lump(p+vec3(0,0,e))-lump(p-vec3(0,0,e)));
  normal = normalize(normal - 1.8 * (mat3(viewMatrix) * g)); }`)
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= 0.93 + 0.14 * lump(vOP * 0.7);");
  };
  return m;
}

// paper fibres + slight posterize, as a screen pass
const paperFrag = /* glsl */ `
uniform float seed;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 px = uv * resolution;
  float fib = n2(px * vec2(0.9, 0.08)) * 0.5 + n2(px * 0.35) * 0.35 + n2(px * 0.05) * 0.15;
  vec3 c = floor(inputColor.rgb * 9.0 + 0.5) / 9.0;
  outputColor = vec4(c * (0.86 + 0.2 * fib), inputColor.a);
}`;
class PaperEffect extends Effect {
  constructor() { super("PaperEffect", paperFrag, { blendFunction: BlendFunction.NORMAL, uniforms: new Map([["seed", new THREE.Uniform(0)]]) }); }
  set seed(v: number) { (this.uniforms.get("seed") as THREE.Uniform).value = v; }
}

// ---------------- the shot ----------------
const place: [string, number, number, number, number][] = [ // name, x, z, rotY, height (m)
  ["stall-red", -2.9, -6.5, 0.5, 2.8], ["stall-green", 3.1, -7.5, -0.4, 2.8], ["tree_oak", -5.0, -11, 0, 6], ["tree_fat", 5.4, -12, 0, 6],
  ["tree_default", -1.8, -17, 0, 6.5], ["windmill", 5, -24, -0.6, 10], ["cart", 2.3, -4.2, 1.2, 1.5], ["lantern", -1.9, -3.4, 0, 2.4],
  ["plant_bushLarge", -3.6, -3.8, 0, 1.3], ["plant_bush", 3.4, -2.6, 0, 0.9], ["flower_redA", -1.5, -1.4, 0, 0.45], ["flower_yellowA", 1.7, -1.0, 0, 0.45],
  ["rock_largeA", 4.6, -5.5, 0.3, 1.0], ["fence_simple", -4.5, -8, 1.57, 1.1], ["fence_simple", -4.5, -9.8, 1.57, 1.1],
];
/** scale a model so its bounding box is `h` metres tall, feet on the ground */
const fit = (o: THREE.Object3D, h: number) => {
  const b = new THREE.Box3().setFromObject(o), s = h / Math.max(1e-3, b.max.y - b.min.y);
  o.scale.setScalar(s); o.position.y -= b.min.y * s;
};

const Scene: React.FC<{ kit: Kit; style: ArtStyle; f: number }> = ({ kit, style, f }) => {
  const L = LOOKS[style];
  const { camera, gl, scene } = useThree();
  const world = useMemo(() => {
    const root = new THREE.Group();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: "#8fbf5a" }));
    ground.rotation.x = -Math.PI / 2; root.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 60), new THREE.MeshStandardMaterial({ color: "#d9c39a" }));
    road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, -20); root.add(road);
    for (const [n, x, z, r, s] of place) {
      if (!kit[n]) continue;
      const o = kit[n].clone(true); fit(o, s); o.position.x = x; o.position.z = z; o.rotation.y = r; root.add(o);
    }
    const people = PEOPLE.filter((n) => kit[n]).map((n) => {
      const o = SkeletonUtils.clone(kit[n]) as THREE.Object3D; fit(o, 1.7); root.add(o);
      const mixer = new THREE.AnimationMixer(o);
      return { o, mixer, clips: (kit[n] as any).animations as THREE.AnimationClip[] };
    });
    restyle(root, style);
    const sun = new THREE.DirectionalLight(L.key[0], L.key[1]); sun.position.set(-6, 10, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, far: 60 }); sun.shadow.bias = -0.0005;
    const fill = new THREE.DirectionalLight(L.fill[0], L.fill[1]); fill.position.set(6, 3, 4);
    const rim = new THREE.DirectionalLight("#fff2d8", style === "cartoon3d" ? 2.2 : 0); rim.position.set(3, 4, -8);
    root.add(sun, fill, rim, new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2]));
    return { root, people };
  }, [kit, style]);
  const fx = useMemo(() => ({
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), vig: new VignetteEffect({ offset: 0.3, darkness: L.vignette }), paper: new PaperEffect(),
    sat: new HueSaturationEffect({ saturation: L.sat }),
    tilt: new TiltShiftEffect({ offset: -0.08, rotation: 0, focusArea: 0.5, feather: 0.3, kernelSize: 3 }),
  }), [style]);

  // time: stop-motion looks hold each pose; held poses "boil" a little between holds
  const tf = Math.floor(f / L.step) * L.step, t = tf / FPS;
  const [a, b] = world.people;
  const pose = (p: typeof a, clip: string, time: number) => {
    p.mixer.stopAllAction(); const c = p.clips.find((x) => x.name === clip); if (!c) return;
    const act = p.mixer.clipAction(c); act.play(); p.mixer.setTime(time % c.duration);
  };
  if (a) { a.o.position.set(-0.6, a.o.position.y, -8 + Math.min(t, 3.0) * 1.75); a.o.rotation.y = 0.1; pose(a, t < 3.0 ? "walk" : "idle", t); }
  if (b) { b.o.position.set(0.75, b.o.position.y, -2.6); b.o.rotation.y = -0.45; pose(b, t > 1.5 ? "emote-yes" : "idle", t > 1.5 ? t - 1.5 : t); }
  const cam = camera as THREE.PerspectiveCamera;
  const jit = L.step > 1 ? (Math.sin(tf * 12.9898) * 0.5) * 0.004 : 0;
  cam.fov = 40; cam.position.set(0.15 + jit, 1.55, 3.4 - 0.3 * (t / 4)); cam.lookAt(0, 0.95, -3); cam.updateProjectionMatrix();
  gl.toneMappingExposure = L.exposure;
  scene.background = new THREE.Color(L.sky[1]);
  scene.fog = new THREE.Fog(L.fog[0], L.fog[1], L.fog[2]);
  fx.paper.seed = Math.floor(tf / 3);
  return (
    <>
      <primitive object={world.root} dispose={null} />
      <mesh position={[0, 30, -80]} scale={[220, 90, 1]}>
        <planeGeometry args={[1, 1]} />
        <shaderMaterial fog={false} depthWrite={false} uniforms={{ a: { value: new THREE.Color(L.sky[0]) }, b: { value: new THREE.Color(L.sky[1]) } }}
          vertexShader="varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
          fragmentShader="uniform vec3 a; uniform vec3 b; varying vec2 v; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(0.35, 1.0, v.y)), 1.0); }" />
      </mesh>
      <EffectComposer multisampling={4}>
        {L.tilt > 0 ? <primitive object={fx.tilt} dispose={null} /> : <></>}
        <primitive object={fx.tone} dispose={null} />
        <primitive object={fx.sat} dispose={null} />
        {style === "paper" ? <primitive object={fx.paper} dispose={null} /> : <></>}
        <primitive object={fx.vig} dispose={null} />
      </EffectComposer>
    </>
  );
};

const StyleShot: React.FC<{ style: ArtStyle }> = ({ style }) => {
  const f = useCurrentFrame();
  const [kit, setKit] = useState<Kit | null>(null);
  const [handle] = useState(() => delayRender("styles kit"));
  useEffect(() => { loadKit().then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
  return (
    <AbsoluteFill>
      {kit ? (
        <ThreeCanvas width={W} height={H} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 38, near: 0.1, far: 400 }}>
          <Scene kit={kit} style={style} f={f} />
        </ThreeCanvas>
      ) : null}
    </AbsoluteFill>
  );
};

export const Cartoon3D: React.FC = () => <StyleShot style="cartoon3d" />;
export const LowPoly: React.FC = () => <StyleShot style="lowpoly" />;
export const Clay: React.FC = () => <StyleShot style="clay" />;
export const Paper: React.FC = () => <StyleShot style="paper" />;
