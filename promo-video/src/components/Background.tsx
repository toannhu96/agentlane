import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { COLOR } from "../theme";

const STREAKS = [
  { lane: -0.32, speed: 1.6, offset: 0, color: COLOR.agent },
  { lane: 0.08, speed: 2.3, offset: 40, color: COLOR.agent },
  { lane: 0.36, speed: 1.2, offset: 90, color: COLOR.human },
  { lane: -0.1, speed: 2.8, offset: 130, color: COLOR.agent },
];

/** A night highway receding to the horizon, with light streaks travelling the lanes and film grain on top. */
export const Background: React.FC<{ intensity?: number }> = ({ intensity = 1 }) => {
  const frame = useCurrentFrame();
  const scroll = (frame * 6) % 120;

  return (
    <AbsoluteFill style={{ background: COLOR.ink, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 70% 55% at 50% 38%, ${COLOR.agentDeep}33, transparent 70%)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: "-50%",
          width: "200%",
          top: "52%",
          height: "110%",
          transform: "perspective(700px) rotateX(72deg)",
          transformOrigin: "50% 0%",
          backgroundImage: `linear-gradient(${COLOR.line} 2px, transparent 2px), linear-gradient(90deg, ${COLOR.line} 2px, transparent 2px)`,
          backgroundSize: "120px 120px",
          backgroundPosition: `0px ${scroll}px`,
          opacity: 0.55 * intensity,
          maskImage: "linear-gradient(to bottom, transparent, black 25%, black)",
        }}
      />
      {STREAKS.map((s, i) => {
        const travel = ((frame * s.speed + s.offset) % 160) / 160;
        const y = interpolate(travel, [0, 1], [560, 1180]);
        const x = 960 + s.lane * interpolate(travel, [0, 1], [200, 2600]);
        const len = interpolate(travel, [0, 1], [10, 260]);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 4 + travel * 6,
              height: len,
              borderRadius: 99,
              background: `linear-gradient(${s.color}00, ${s.color})`,
              boxShadow: `0 0 24px ${s.color}`,
              opacity: interpolate(travel, [0, 0.1, 0.85, 1], [0, 0.9, 0.9, 0]) * intensity,
              transform: `rotate(${-s.lane * 55}deg)`,
            }}
          />
        );
      })}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 45%, #000000cc 100%)" }} />
      <Grain />
    </AbsoluteFill>
  );
};

const Grain: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ opacity: 0.07, mixBlendMode: "screen" }}>
      <svg width="100%" height="100%">
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={Math.floor(frame / 2)} />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};
