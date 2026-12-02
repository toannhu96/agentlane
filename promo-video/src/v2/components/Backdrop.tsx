import { AbsoluteFill, staticFile, useCurrentFrame } from "remotion";
import { COLOR } from "../../theme";

/**
 * Ink background with a soft glow, receding lane lines and a static grain texture
 * (a tiled PNG shifted each frame: far cheaper to render than an SVG noise filter).
 */
export const Backdrop: React.FC<{ glow?: string; speed?: number }> = ({ glow = COLOR.agentDeep, speed = 1 }) => {
  const frame = useCurrentFrame();
  const dash = -((frame * 14 * speed) % 160);
  return (
    <AbsoluteFill style={{ background: COLOR.ink }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 65% 55% at 50% 42%, ${glow}55, transparent 72%)` }} />
      <svg width="1920" height="1080" style={{ position: "absolute", opacity: 0.35 }}>
        {[-3, -2, -1, 1, 2, 3].map((i) => (
          <line
            key={i}
            x1={960 + i * 40}
            y1={560}
            x2={960 + i * 520}
            y2={1080}
            stroke={Math.abs(i) === 1 ? COLOR.agentDeep : COLOR.line}
            strokeWidth={2}
            strokeDasharray={Math.abs(i) === 1 ? "60 100" : undefined}
            strokeDashoffset={Math.abs(i) === 1 ? dash : undefined}
          />
        ))}
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 50%, #000000d0 100%)" }} />
      <div
        style={{
          position: "absolute",
          width: 2560,
          height: 1600,
          left: -((frame * 37) % 512),
          top: -((frame * 23) % 512),
          backgroundImage: `url(${staticFile("v2/noise.png")})`,
          backgroundRepeat: "repeat",
          opacity: 0.05,
          mixBlendMode: "screen",
        }}
      />
    </AbsoluteFill>
  );
};
