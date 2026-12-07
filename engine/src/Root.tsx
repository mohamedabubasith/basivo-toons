import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES, W as BridgeShort_W, H as BridgeShort_H, FramingProbe as BridgeShortFraming } from "./videos/bridge/Bridge";
// toon:imports (toon.py new adds lines above this one)

// [id, component, frames, width, height]: every video has its own frame size (W, H in its Bridge.tsx);
// <Id>Framing is its all-frames framing check (toon.py framing), one frame, nothing drawn.
const VIDEOS: [string, React.FC, number, number, number][] = [
  ["BridgeShort", BridgeShort, BRIDGE_FRAMES, BridgeShort_W, BridgeShort_H],
  ["BridgeShortFraming", BridgeShortFraming, 1, 64, 64],
  // toon:videos (toon.py new adds lines above this one)
];

export const Root: React.FC = () => (
  <>
    {VIDEOS.map(([id, C, frames, width, height]) => (
      <Composition key={id} id={id} component={C} durationInFrames={frames} fps={30} width={width} height={height} />
    ))}
  </>
);
