import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { Background } from "./components/Background";
import { Cta, Lanes, Trust } from "./scenes/Closing";
import { How, Verify } from "./scenes/Mechanism";
import { Hook, Rise } from "./scenes/Opening";
import { ProblemScene } from "./scenes/Problem";
import { Reframe, Reveal } from "./scenes/Turn";
import { END_SECONDS, SCENES, type SceneName } from "./timeline";
import { FPS } from "./theme";

const SCENE_VIEWS: Record<SceneName, React.FC> = {
  hook: Hook,
  rise: Rise,
  problem: ProblemScene,
  reframe: Reframe,
  reveal: Reveal,
  how: How,
  verify: Verify,
  trust: Trust,
  lanes: Lanes,
  cta: Cta,
};

/** Overlap between neighbouring scenes so one fades out while the next fades in. */
const OVERLAP = 0.3;

export const Promo: React.FC = () => {
  const frame = useCurrentFrame();
  // The highway dims while the problem is on screen and brightens from the reveal onward.
  const intensity = interpolate(
    frame,
    [SCENES.problem.start, SCENES.problem.start + 1, SCENES.reveal.start, SCENES.reveal.start + 1].map((s) => s * FPS),
    [1, 0.35, 0.35, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const masterFade = interpolate(frame, [(END_SECONDS - 1) * FPS, END_SECONDS * FPS], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ opacity: masterFade, background: "#000" }}>
      <Background intensity={intensity} />
      {(Object.keys(SCENES) as SceneName[]).map((name) => {
        const { start, end } = SCENES[name];
        const View = SCENE_VIEWS[name];
        const from = Math.round(Math.max(0, start - OVERLAP) * FPS);
        const to = Math.round(Math.min(END_SECONDS, end + OVERLAP) * FPS);
        const fade = OVERLAP * FPS;
        const opacity = interpolate(frame, [from, from + fade, to - fade, to], [start === 0 ? 1 : 0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <Sequence key={name} from={from} durationInFrames={to - from} name={name}>
            <AbsoluteFill style={{ opacity }}>
              <SceneOffset offsetFrames={Math.round(start * FPS) - from}>
                <View />
              </SceneOffset>
            </AbsoluteFill>
          </Sequence>
        );
      })}
      <Audio src={staticFile("voiceover.mp3")} />
    </AbsoluteFill>
  );
};

/** Shifts the scene clock so frame 0 inside a scene is its nominal start, despite the early fade-in. */
const SceneOffset: React.FC<{ offsetFrames: number; children: React.ReactNode }> = ({ offsetFrames, children }) => (
  <Sequence from={-offsetFrames} layout="none">
    {children}
  </Sequence>
);
