import { Easing, interpolate, spring, useCurrentFrame } from "remotion";
import { FPS } from "../theme";

/** Absolute time in seconds. v2 scenes are not wrapped in Sequences, so this is the video clock. */
export const useTime = (): number => useCurrentFrame() / FPS;

const OUT_EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const IN_OUT = Easing.bezier(0.65, 0, 0.35, 1);

/** 0 -> 1 with an expo-out ease, starting at absolute second `at`. */
export const ease = (t: number, at: number, dur = 0.5): number =>
  interpolate(t, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: OUT_EXPO });

/** 0 -> 1 spring with a little overshoot, starting at absolute second `at`. */
export const pop = (t: number, at: number, damping = 13): number =>
  spring({ frame: Math.max(0, (t - at) * FPS), fps: FPS, config: { damping, mass: 0.7 } });

/** Visible window for a scene with short cross-fades at both ends. */
export const sceneOpacity = (t: number, start: number, end: number, fade = 0.25): number =>
  interpolate(t, [start - fade, start, end, end + fade], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

export interface Key {
  at: number;
  x: number;
  y: number;
  zoom: number;
}

/** Camera position between keyframes, eased in and out, like a smooth screen-recording zoom. */
export function camera(t: number, keys: Key[], move = 0.7): Key {
  let current = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t < k.at) break;
    const p = interpolate(t, [k.at, k.at + move], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: IN_OUT });
    current = {
      at: k.at,
      x: current.x + (k.x - current.x) * p,
      y: current.y + (k.y - current.y) * p,
      zoom: current.zoom + (k.zoom - current.zoom) * p,
    };
  }
  return current;
}

export const rise = (p: number, distance = 30): React.CSSProperties => ({
  opacity: p,
  transform: `translateY(${(1 - p) * distance}px)`,
});
