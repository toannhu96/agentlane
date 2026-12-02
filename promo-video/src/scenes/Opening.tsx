import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { pop, ramp, riseIn, since } from "../lib/anim";
import { CUE, SCENES } from "../timeline";
import { COLOR, FONT_MONO } from "../theme";
import { Eyebrow, SceneFrame, Words } from "../components/ui";

const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** "The internet was built for people. But look who's knocking now." */
export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.hook.start;
  const knock = ramp(frame, S, CUE.knocking, 1.4);

  return (
    <SceneFrame>
      {Array.from({ length: 70 }).map((_, i) => {
        const fromLeft = rand(i, 1) > 0.5;
        const startX = fromLeft ? -80 : 2000;
        const targetX = 560 + rand(i, 2) * 800;
        const targetY = 180 + rand(i, 3) * 720;
        const delay = rand(i, 4) * 0.8;
        const p = interpolate(knock - delay * 0.5, [0, 1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const x = interpolate(p, [0, 1], [startX, targetX]);
        const y = interpolate(p, [0, 1], [targetY + (rand(i, 5) - 0.5) * 400, targetY]);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 10,
              height: 10,
              borderRadius: 99,
              background: COLOR.agent,
              boxShadow: `0 0 18px ${COLOR.agent}`,
              opacity: p * 0.8,
            }}
          />
        );
      })}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 34 }}>
        <Eyebrow style={riseIn(ramp(frame, S, 0.1))}>2026 · the web, rewritten</Eyebrow>
        <Words text="The internet was built for people." progressFrames={since(frame, S, 0.2)} size={104} />
        <Words
          text="But look who's knocking now."
          progressFrames={since(frame, S, CUE.knocking)}
          size={104}
          highlight={{ knocking: COLOR.agent }}
        />
      </AbsoluteFill>
    </SceneFrame>
  );
};

const VERBS = ["researching", "booking", "buying", "filling out forms"];

/** Agents do real work; a growing share of traffic is theirs. */
export const Rise: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.rise.start;
  const verbIndex = Math.min(VERBS.length - 1, Math.max(0, Math.floor(since(frame, S, CUE.verbs) / 27)));
  const verbIn = pop(frame, S, CUE.verbs + verbIndex * 0.9, 16);
  const chart = ramp(frame, S, CUE.trafficLine, 3.2);

  const W = 760;
  const H = 420;
  const points = (fn: (t: number) => number) =>
    Array.from({ length: 41 }, (_, i) => {
      const t = i / 40;
      return `${t * W},${H - fn(t) * H}`;
    }).join(" ");
  const agents = points((t) => 0.08 + 0.86 * Math.pow(t, 2.4));
  const people = points((t) => 0.55 + 0.05 * Math.sin(t * 6));
  const dash = 2000 * (1 - chart);

  return (
    <SceneFrame>
      <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 140px", gap: 100 }}>
        <div style={{ flex: 1 }}>
          <Eyebrow style={riseIn(ramp(frame, S, CUE.verbs - 0.4))}>AI agents are</Eyebrow>
          <div
            style={{
              fontSize: 132,
              fontWeight: 700,
              letterSpacing: "-0.04em",
              lineHeight: 1,
              marginTop: 26,
              color: COLOR.agent,
              textShadow: `0 0 60px ${COLOR.agent}66`,
              ...riseIn(verbIn, 60),
            }}
          >
            {VERBS[verbIndex]}
          </div>
          <div style={{ fontSize: 48, color: COLOR.muted, marginTop: 30, ...riseIn(ramp(frame, S, CUE.verbs + 0.3)) }}>
            …for us. Every day.
          </div>
        </div>
        <div style={{ width: W, ...riseIn(ramp(frame, S, CUE.trafficLine - 0.3)) }}>
          <Eyebrow color={COLOR.muted}>Share of web traffic</Eyebrow>
          <svg width={W} height={H + 20} style={{ marginTop: 24, overflow: "visible" }}>
            {[0.25, 0.5, 0.75].map((g) => (
              <line key={g} x1={0} x2={W} y1={H * g} y2={H * g} stroke={COLOR.line} strokeWidth={2} />
            ))}
            <polyline points={people} fill="none" stroke={COLOR.human} strokeWidth={6} strokeDasharray={2000} strokeDashoffset={dash} strokeLinecap="round" />
            <polyline
              points={agents}
              fill="none"
              stroke={COLOR.agent}
              strokeWidth={8}
              strokeDasharray={2000}
              strokeDashoffset={dash}
              strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 16px ${COLOR.agent})` }}
            />
          </svg>
          <div style={{ display: "flex", gap: 40, fontFamily: FONT_MONO, fontSize: 24, marginTop: 18 }}>
            <span style={{ color: COLOR.agent }}>● agents</span>
            <span style={{ color: COLOR.human }}>● people</span>
            <span style={{ color: COLOR.muted, marginLeft: "auto" }}>illustrative trend</span>
          </div>
        </div>
      </AbsoluteFill>
    </SceneFrame>
  );
};
