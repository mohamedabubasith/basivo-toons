import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES, W as BridgeShort_W, H as BridgeShort_H, OUT_FPS as BridgeShort_FPS, FramingProbe as BridgeShortFraming } from "./videos/bridge/Bridge";
// toon:imports (toon.py new adds lines above this one)

// [id, component, frames, width, height, fps]: every video has its own frame size and frame rate (its format.ts);
// <Id>Framing is its all-frames framing check (toon.py framing), one frame, nothing drawn.
const VIDEOS: [string, React.FC, number, number, number, number][] = [
  ["BridgeShort", BridgeShort, BRIDGE_FRAMES, BridgeShort_W, BridgeShort_H, BridgeShort_FPS],
  ["BridgeShortFraming", BridgeShortFraming, 1, 64, 64, 30],
  // toon:videos (toon.py new adds lines above this one)
];

export const Root: React.FC = () => (
  <>
    {VIDEOS.map(([id, C, frames, width, height, fps]) => (
      <Composition key={id} id={id} component={C} durationInFrames={frames} fps={fps} width={width} height={height} />
    ))}
  </>
);
