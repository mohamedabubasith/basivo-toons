import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
// toon:imports (toon.py new adds lines above this one)

const VIDEOS: [string, React.FC, number][] = [
  ["BridgeShort", BridgeShort, BRIDGE_FRAMES],
  // toon:videos (toon.py new adds lines above this one)
];

export const Root: React.FC = () => (
  <>
    {VIDEOS.map(([id, C, frames]) => (
      <Composition key={id} id={id} component={C} durationInFrames={frames} fps={30} width={1080} height={1920} />
    ))}
  </>
);
