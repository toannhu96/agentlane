import { loadFont as loadDisplay } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

const display = loadDisplay("normal", { weights: ["400", "500", "700"], subsets: ["latin"] });
const mono = loadMono("normal", { weights: ["400", "600"], subsets: ["latin"] });

export const FONT_DISPLAY = display.fontFamily;
export const FONT_MONO = mono.fontFamily;

/** Night-highway palette: ink background, signal green for verified agents, amber for humans, red for blocks. */
export const COLOR = {
  ink: "#05070c",
  inkRaised: "#0c111b",
  line: "#1d2635",
  text: "#eef2f7",
  muted: "#8391a7",
  agent: "#3dffa8",
  agentDeep: "#0b6e4f",
  human: "#ffb547",
  danger: "#ff5a5f",
  chain: "#f3ba2f",
} as const;

export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;
