// Themes: one line picks the look of the whole world. A theme swaps the Kenney models the layout places (same spots,
// different props) and, for night themes, replaces the day/golden light and sky with its own. Models come from
// `toon.py assets <project> --theme <name>` (Kenney CC0 kits, see THEME_KITS in scripts/toon.py).
import type { LightPreset, WorldLook } from "./lights";

export type ThemeName = "village" | "horror";
/** the theme this video uses: "village" (sunny river town, the default) or "horror" (moonlit graveyard, fog) */
export const THEME: ThemeName = "village";

/** village model name (KENNEY in world.ts) -> the model this theme puts in its place (public/themes/<theme>/<name>.glb) */
export const SWAP: Record<ThemeName, Record<string, string>> = {
  village: {},
  horror: {
    tree_oak: "pine-crooked", tree_default: "tree_default_dark", tree_detailed: "tree_detailed_dark", tree_fat: "tree_fat_darkh",
    tree_cone: "pine-fall-crooked", "tree-high-round": "tree_tall_dark", tree: "pine-crooked", plant_bushLarge: "plant_bushLarge",
    plant_bushDetailed: "hanging_moss", plant_bush: "stump_old", hedge: "iron-fence", flower_redA: "pumpkin-carved",
    flower_yellowA: "candle-multiple", flower_purpleA: "gravestone-round", grass_large: "grass_large", grass: "grass",
    lily_large: "lily_large", lantern: "lantern-candle", cart: "coffin-old", "stall-red": "crypt-small", "stall-green": "crypt-a",
    "stall-bench": "bench-damaged", "banner-red": "gravestone-cross-large", "banner-green": "gravestone-bevel", windmill: "crypt-large",
    canoe: "canoe",
  },
};

/** where model `n` is loaded from for this theme */
export const modelPath = (n: string) => (SWAP[THEME][n] ? `themes/${THEME}/${SWAP[THEME][n]}.glb` : `bridge/kenney/${n}.glb`);

// ---- night: cold moon low in the sky, blue-violet sky, close blue-green fog, muted colours ----
const NIGHT: LightPreset = {
  az: 40, el: 20,
  lit: [0.62, 0.72, 1.05], shade: [0.08, 0.09, 0.19], lift: [0.03, 0.04, 0.1], lambert: 0.35, sideK: 0.8, term: 0.15,
  charTint: [0.74, 0.82, 1.0], charShade: 0.8, charGrad: 0.12, bodyGrad: 0.25, sideTint: [0.75, 0.8, 1.0],
  blob: [0.5, 0.5, 0.64], actorShadow: true,
  top: "#0b0f24", hor: "#2a3a5a", skyCurve: [0.0, 0.5, 0.8], fog: "#24344c", fogNear: 10, fogFar: 140, sunDisc: "#e8eeff",
  sunCol: "#b8c8ff", sunI: 1.6, sky: "#3a4a70", ground: "#1c1a24", hemiI: 0.35,
  bias: -0.0004, normalBias: 0.02,
};
const NIGHT_LOOK: WorldLook = {
  sky: { c: ["#2c3c5c", "#22304e", "#18223e", "#10172e", "#080c1e"], e: [0, 4, 10, 20, 40] },
  water: { near: "#0e2a38", mid: "#0b2030", far: "#16283c", crest: "#4a6a80", trough: "#06121c", glint: "#dfe8ff", shade: [0.4, 0.45, 0.6] },
  cloud: { lit: "#5a6888", mid: "#3c4868", shade: "#262e48" },
  bounce: [0, 0, 0],
  sat: 0.75,
};

/** lights.ts calls this once: night themes overwrite both presets, so every shot (day or golden) plays at night */
export function applyTheme(lights: Record<"day" | "golden", LightPreset>, look: Record<"day" | "golden", WorldLook>) {
  if (THEME !== "horror") return;
  for (const k of ["day", "golden"] as const) {
    Object.assign(lights[k], structuredClone(NIGHT));
    Object.assign(look[k], structuredClone(NIGHT_LOOK));
  }
}
