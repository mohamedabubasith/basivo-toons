import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES, W as BridgeShort_W, H as BridgeShort_H, OUT_FPS as BridgeShort_FPS, FramingProbe as BridgeShortFraming } from "./videos/bridge/Bridge";
import { Cartoon3D, LowPoly, Clay, Paper, W as ST_W, H as ST_H, FPS as ST_FPS, FRAMES as ST_FRAMES } from "./videos/styles/Styles";
// toon:imports (toon.py new adds lines above this one)

// [id, component, frames, width, height, fps]: every video has its own frame size and frame rate (its format.ts);
// <Id>Framing is its all-frames framing check (toon.py framing), one frame, nothing drawn.
const VIDEOS: [string, React.FC, number, number, number, number][] = [
  ["BridgeShort", BridgeShort, BRIDGE_FRAMES, BridgeShort_W, BridgeShort_H, BridgeShort_FPS],
  ["BridgeShortFraming", BridgeShortFraming, 1, 64, 64, 30],
  ["StyleCartoon3D", Cartoon3D, ST_FRAMES, ST_W, ST_H, ST_FPS],
  ["StyleLowPoly", LowPoly, ST_FRAMES, ST_W, ST_H, ST_FPS],
  ["StyleClay", Clay, ST_FRAMES, ST_W, ST_H, ST_FPS],
  ["StylePaper", Paper, ST_FRAMES, ST_W, ST_H, ST_FPS],
  // toon:videos (toon.py new adds lines above this one)
];

export const Root: React.FC = () => (
  <>
    {VIDEOS.map(([id, C, frames, width, height, fps]) => (
      <Composition key={id} id={id} component={C} durationInFrames={frames} fps={fps} width={width} height={height} />
    ))}
  </>
);
