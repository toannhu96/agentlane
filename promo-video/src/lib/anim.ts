import { Easing, interpolate, spring } from "remotion";
import { FPS } from "../theme";

/** Frames since an absolute cue, given the current scene's start (both in seconds). */
export const since = (frame: number, sceneStart: number, cue: number): number => frame - (cue - sceneStart) * FPS;

/** 0 -> 1 spring that starts at a cue. */
export function pop(frame: number, sceneStart: number, cue: number, damping = 14): number {
  return spring({ frame: since(frame, sceneStart, cue), fps: FPS, config: { damping, mass: 0.8 } });
}

/** 0 -> 1 eased ramp over `seconds`, starting at a cue. */
export function ramp(frame: number, sceneStart: number, cue: number, seconds = 0.6): number {
  return interpolate(since(frame, sceneStart, cue), [0, seconds * FPS], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
}

/** Style for text that rises and sharpens into place. */
export function riseIn(progress: number, distance = 40): React.CSSProperties {
  return {
    opacity: progress,
    transform: `translateY(${(1 - progress) * distance}px)`,
    filter: `blur(${(1 - progress) * 8}px)`,
  };
}
