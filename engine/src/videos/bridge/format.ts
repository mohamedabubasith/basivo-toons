// The video's output format. `toon.py new --size WxH --fps N` writes this file.
// Everything in story.ts (shots, cameras, words.json, the sound timeline) is timed in STORY frames at 30 per second.
// The video itself plays at OUT_FPS: each output frame poses the story at a fractional story frame, so 60 fps is
// twice as smooth with the same timings, and switching back to 30 changes nothing else.
/** the frame size the user asked for (`toon.py new --size`). Cameras, framing and the checks all follow it. */
export const W = 1080, H = 1920;
/** output frames per second (60 = smooth camera moves; 30 = half the render time) */
export const OUT_FPS = 60;
/** story frames per second: every frame number in story.ts, words.json and the sound scripts */
export const STORY_FPS = 30;
/** output frame -> story frame (fractional) */
export const storyFrame = (outFrame: number) => (outFrame * STORY_FPS) / OUT_FPS;
/** story frames -> output frames (composition length) */
export const outFrames = (storyFrames: number) => Math.round((storyFrames * OUT_FPS) / STORY_FPS);
