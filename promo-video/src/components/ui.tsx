import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { COLOR, FONT_DISPLAY, FONT_MONO } from "../theme";

/** Wraps a scene with the shared type settings and a slow push-in. Fades are handled by Promo. */
export const SceneFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const scale = 1 + Math.max(0, frame) * 0.00012;
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})`, fontFamily: FONT_DISPLAY, color: COLOR.text }}>
      {children}
    </AbsoluteFill>
  );
};

/** A line of display type whose words rise in one after another. */
export const Words: React.FC<{
  text: string;
  progressFrames: number;
  size: number;
  color?: string;
  weight?: number;
  highlight?: Record<string, string>;
  stagger?: number;
}> = ({ text, progressFrames, size, color = COLOR.text, weight = 700, highlight = {}, stagger = 3 }) => {
  const words = text.split(" ");
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `0 ${size * 0.28}px` }}>
      {words.map((word, i) => {
        const p = interpolate(progressFrames - i * stagger, [0, 12], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const clean = word.replace(/[.,]/g, "");
        return (
          <span
            key={i}
            style={{
              fontSize: size,
              fontWeight: weight,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: highlight[clean] ?? color,
              opacity: p,
              transform: `translateY(${(1 - p) * size * 0.5}px)`,
              filter: `blur(${(1 - p) * 10}px)`,
              textShadow: highlight[clean] ? `0 0 40px ${highlight[clean]}88` : undefined,
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

export const Eyebrow: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({
  children,
  color = COLOR.agent,
  style,
}) => (
  <div
    style={{
      fontFamily: FONT_MONO,
      fontSize: 24,
      letterSpacing: "0.28em",
      textTransform: "uppercase",
      color,
      ...style,
    }}
  >
    {children}
  </div>
);

/** Frosted panel with an inner glow on top. */
export const Panel: React.FC<{ children: React.ReactNode; accent?: string; style?: React.CSSProperties }> = ({
  children,
  accent = COLOR.agent,
  style,
}) => (
  <div
    style={{
      background: `linear-gradient(160deg, ${COLOR.inkRaised}f2, ${COLOR.ink}e6)`,
      border: `1.5px solid ${accent}55`,
      borderRadius: 28,
      boxShadow: `0 30px 80px #000000aa, inset 0 1px 0 ${accent}44, 0 0 60px ${accent}1a`,
      padding: 40,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Code: React.FC<{ children: React.ReactNode; size?: number; color?: string }> = ({
  children,
  size = 26,
  color = COLOR.text,
}) => <div style={{ fontFamily: FONT_MONO, fontSize: size, color, whiteSpace: "pre", lineHeight: 1.5 }}>{children}</div>;
