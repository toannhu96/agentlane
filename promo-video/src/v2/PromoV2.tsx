import { AbsoluteFill, Audio, Sequence, interpolate, staticFile } from "remotion";
import { COLOR, FONT_DISPLAY, FPS } from "../theme";
import { Backdrop } from "./components/Backdrop";
import { Captions } from "./components/Words";
import { useTime } from "./lib";
import { Cta, Lanes, Trust } from "./scenes/Closing";
import { Hook, Reveal, WhyNow } from "./scenes/Opening";
import { Register, Signed, Verify } from "./scenes/Proof";
import { END_SECONDS, MUSIC_DROP, SCENE, VOICE_OFFSET, cue, type SceneKey } from "./timing";

const VIEWS: Record<SceneKey, React.FC<{ t: number }>> = {
  hook: Hook,
  why: WhyNow,
  reveal: Reveal,
  register: Register,
  signed: Signed,
  verify: Verify,
  lanes: Lanes,
  trust: Trust,
  cta: Cta,
};

/** Sound effects, each placed on a measured word or a scene cut. */
const SFX: Array<{ src: string; at: number; volume: number }> = [
  { src: "v2/sfx-impact.mp3", at: cue("wall.") - 0.05, volume: 0.8 },
  { src: "v2/sfx-whoosh.mp3", at: SCENE.why[0] - 0.3, volume: 0.45 },
  { src: "v2/sfx-whoosh.mp3", at: SCENE.reveal[0] - 0.35, volume: 0.6 },
  { src: "v2/sfx-impact.mp3", at: MUSIC_DROP - 0.03, volume: 0.55 },
  { src: "v2/sfx-whoosh.mp3", at: SCENE.register[0] - 0.3, volume: 0.4 },
  { src: "v2/sfx-chime.mp3", at: cue("BNB Chain,") + 0.05, volume: 0.45 },
  { src: "v2/sfx-typing.mp3", at: SCENE.signed[0] + 0.15, volume: 0.35 },
  { src: "v2/sfx-whoosh.mp3", at: SCENE.verify[0] - 0.3, volume: 0.4 },
  { src: "v2/sfx-chime.mp3", at: cue("Status"), volume: 0.5 },
  { src: "v2/sfx-impact.mp3", at: cue("No CAPTCHA.") - 0.03, volume: 0.4 },
  { src: "v2/sfx-whoosh.mp3", at: SCENE.cta[0] - 0.3, volume: 0.45 },
  { src: "v2/sfx-impact.mp3", at: cue("AgentLane.", 2) - 0.1, volume: 0.5 },
];

/** Music sits low under speech, rises on the drop and the ending, and fades out at the end. */
function musicVolume(f: number): number {
  const t = f / FPS;
  return interpolate(
    t,
    [0, 0.4, MUSIC_DROP - 0.2, MUSIC_DROP, MUSIC_DROP + 1.2, MUSIC_DROP + 2.2, cue("AgentLane.", 2), cue("AgentLane.", 2) + 0.6, END_SECONDS - 2.2, END_SECONDS],
    [0.5, 0.2, 0.2, 0.55, 0.55, 0.2, 0.2, 0.45, 0.45, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
}

export const PromoV2: React.FC = () => {
  const t = useTime();
  const dropSpeed = interpolate(t, [MUSIC_DROP - 0.3, MUSIC_DROP + 1.5], [1, 3], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: "#000", color: COLOR.text, fontFamily: FONT_DISPLAY }}>
      <Backdrop speed={t < MUSIC_DROP ? 0.6 : dropSpeed} />
      {(Object.keys(SCENE) as SceneKey[]).map((key) => {
        const [a, b] = SCENE[key];
        if (t < a - 0.3 || t > b + 0.3) return null;
        const View = VIEWS[key];
        return <View key={key} t={t} />;
      })}
      <Captions
        t={t}
        hiddenRanges={[
          [0, SCENE.reveal[1]],
          [cue("No CAPTCHA.") - 0.1, SCENE.verify[1]],
          [cue("agent I D dot mermail") - 0.1, END_SECONDS],
        ]}
      />
      <Audio src={staticFile("v2/music.mp3")} volume={musicVolume} />
      <Sequence from={Math.round(VOICE_OFFSET * FPS)} layout="none">
        <Audio src={staticFile("v2/voice.mp3")} />
      </Sequence>
      {SFX.map((s, i) => (
        <Sequence key={i} from={Math.max(0, Math.round(s.at * FPS))} layout="none">
          <Audio src={staticFile(s.src)} volume={s.volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
