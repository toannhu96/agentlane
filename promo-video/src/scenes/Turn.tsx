import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { pop, ramp, riseIn, since } from "../lib/anim";
import { CUE, SCENES } from "../timeline";
import { COLOR } from "../theme";
import { Eyebrow, SceneFrame, Words } from "../components/ui";

/** "An agent working for you isn't a bot. It's a user. Your user." */
export const Reframe: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.reframe.start;
  const strike = ramp(frame, S, CUE.user - 0.5, 0.4);
  const user = pop(frame, S, CUE.user, 11);
  const yours = ramp(frame, S, CUE.yourUser, 0.6);

  return (
    <SceneFrame>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 40 }}>
        <Words text="An agent working for you isn't a" progressFrames={since(frame, S, CUE.notBot)} size={84} weight={500} color={COLOR.muted} stagger={2} />
        <div style={{ position: "relative", height: 240, width: 1200, display: "flex", justifyContent: "center", alignItems: "center" }}>
          <div
            style={{
              position: "absolute",
              fontSize: 220,
              fontWeight: 700,
              letterSpacing: "-0.04em",
              color: COLOR.danger,
              opacity: interpolate(user, [0, 1], [1, 0]) * ramp(frame, S, CUE.notBot + 1.2, 0.5),
              transform: `translateY(${-user * 120}px) scale(${1 - user * 0.3})`,
            }}
          >
            bot
            <div
              style={{
                position: "absolute",
                left: -20,
                top: "52%",
                height: 16,
                width: `${strike * 110}%`,
                background: COLOR.text,
                borderRadius: 8,
              }}
            />
          </div>
          <div
            style={{
              position: "absolute",
              fontSize: 240,
              fontWeight: 700,
              letterSpacing: "-0.05em",
              color: COLOR.agent,
              textShadow: `0 0 90px ${COLOR.agent}88`,
              opacity: user,
              transform: `translateY(${(1 - user) * 140}px) scale(${0.7 + user * 0.3})`,
            }}
          >
            user.
          </div>
        </div>
        <div style={{ fontSize: 64, fontWeight: 500, ...riseIn(yours) }}>
          Your user<span style={{ color: COLOR.agent }}>.</span>
        </div>
      </AbsoluteFill>
    </SceneFrame>
  );
};

/** Wordmark reveal: "Meet AgentLane. A fast lane for verified AI agents." */
export const Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.reveal.start;
  const lanes = ramp(frame, S, CUE.brand - 0.4, 1.2);
  const word = "AgentLane";
  const tag = ramp(frame, S, CUE.tagline, 0.8);

  return (
    <SceneFrame>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <LaneMark progress={lanes} size={180} />
        <div style={{ display: "flex", marginTop: 40 }}>
          {word.split("").map((ch, i) => {
            const p = pop(frame, S, CUE.brand + i * 0.05, 13);
            return (
              <span
                key={i}
                style={{
                  fontSize: 200,
                  fontWeight: 700,
                  letterSpacing: "-0.05em",
                  color: i >= 5 ? COLOR.agent : COLOR.text,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 80}px) rotate(${(1 - p) * 12}deg)`,
                  textShadow: i >= 5 ? `0 0 70px ${COLOR.agent}77` : undefined,
                  display: "inline-block",
                }}
              >
                {ch}
              </span>
            );
          })}
        </div>
        <Eyebrow style={{ fontSize: 32, marginTop: 30, ...riseIn(tag) }}>A fast lane for verified AI agents</Eyebrow>
      </AbsoluteFill>
    </SceneFrame>
  );
};

/** Two lane lines converging toward a point, the brand mark. */
export const LaneMark: React.FC<{ progress: number; size: number }> = ({ progress, size }) => {
  const len = 260;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id="lane" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={COLOR.agent} />
          <stop offset="1" stopColor={COLOR.agent} stopOpacity={0.15} />
        </linearGradient>
      </defs>
      {[
        "M14 96 L46 8",
        "M86 96 L54 8",
      ].map((d) => (
        <path key={d} d={d} stroke="url(#lane)" strokeWidth={9} strokeLinecap="round" fill="none" strokeDasharray={len} strokeDashoffset={len * (1 - progress)} />
      ))}
      {[0.25, 0.55, 0.82].map((t, i) => (
        <rect
          key={i}
          x={47}
          y={96 - t * 88}
          width={6}
          height={10 - t * 6}
          rx={3}
          fill={COLOR.text}
          opacity={interpolate(progress, [0.3 + i * 0.2, 0.5 + i * 0.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
        />
      ))}
    </svg>
  );
};
