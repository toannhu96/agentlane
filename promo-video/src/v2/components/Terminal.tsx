import { COLOR, FONT_MONO } from "../../theme";
import { ease } from "../lib";

export interface Seg {
  text: string;
  color?: string;
  /** Glow-highlight this segment from this absolute second on. */
  mark?: number;
}

export interface Line {
  /** Absolute second the line starts (typing for commands, appearing for output). */
  at: number;
  cmd?: boolean;
  segs: Seg[];
}

const CHARS_PER_SECOND = 55;

/** A terminal window that types commands and reveals real captured output line by line. */
export const Terminal: React.FC<{
  t: number;
  lines: Line[];
  title?: string;
  width: number;
  fontSize?: number;
  accent?: string;
  style?: React.CSSProperties;
}> = ({ t, lines, title = "zsh — agentlane", width, fontSize = 27, accent = COLOR.agent, style }) => (
  <div
    style={{
      width,
      borderRadius: 22,
      overflow: "hidden",
      background: "#070a10f2",
      border: `1.5px solid ${accent}55`,
      boxShadow: `0 40px 120px #000000c0, 0 0 60px ${accent}22`,
      ...style,
    }}
  >
    <div style={{ height: 54, display: "flex", alignItems: "center", gap: 10, padding: "0 22px", borderBottom: `1px solid ${COLOR.line}` }}>
      {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
        <div key={c} style={{ width: 14, height: 14, borderRadius: 99, background: c }} />
      ))}
      <div style={{ flex: 1, textAlign: "center", fontFamily: FONT_MONO, fontSize: 19, color: COLOR.muted, marginRight: 60 }}>{title}</div>
    </div>
    <div style={{ padding: "26px 32px 32px", fontFamily: FONT_MONO, fontSize, lineHeight: 1.5, color: COLOR.text }}>
      {lines.map((line, i) => {
        if (t < line.at) return null;
        const full = line.segs.map((s) => s.text).join("");
        const shown = line.cmd ? Math.floor((t - line.at) * CHARS_PER_SECOND) : full.length;
        let left = shown;
        const typing = line.cmd && shown < full.length;
        return (
          <div key={i} style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", opacity: line.cmd ? 1 : ease(t, line.at, 0.25) }}>
            {line.cmd ? <span style={{ color: accent }}>❯ </span> : null}
            {line.segs.map((seg, j) => {
              const part = seg.text.slice(0, Math.max(0, left));
              left -= seg.text.length;
              const lit = seg.mark === undefined ? 0 : ease(t, seg.mark, 0.3);
              return (
                <span
                  key={j}
                  style={{
                    color: seg.color ?? (line.cmd ? COLOR.text : COLOR.muted),
                    background: lit ? `${seg.color ?? accent}${Math.round(lit * 0x30).toString(16).padStart(2, "0")}` : undefined,
                    boxShadow: lit ? `0 0 0 ${3 * lit}px ${seg.color ?? accent}88` : undefined,
                    borderRadius: 6,
                  }}
                >
                  {part}
                </span>
              );
            })}
            {typing || (i === lines.length - 1 && Math.floor(t * 2) % 2 === 0) ? <span style={{ color: accent }}>▍</span> : null}
          </div>
        );
      })}
    </div>
  </div>
);
