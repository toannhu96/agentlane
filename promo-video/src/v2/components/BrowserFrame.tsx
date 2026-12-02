import { Img, staticFile } from "remotion";
import { COLOR, FONT_MONO } from "../../theme";
import { camera, ease, type Key } from "../lib";

export interface Highlight {
  at: number;
  until?: number;
  /** Rectangle in screenshot pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  /** Put the label above the box instead of below it, to keep page text visible. */
  labelAbove?: boolean;
  color?: string;
}

interface Props {
  t: number;
  src: string;
  /** Natural size of the screenshot in pixels. */
  imgW: number;
  imgH: number;
  /** Only this many screenshot pixels from the top are ever shown (crops banners). */
  visibleH?: number;
  url: string;
  width: number;
  keys: Key[];
  highlights?: Highlight[];
  style?: React.CSSProperties;
}

const BAR = 64;

/** A real screenshot inside a browser window, with smooth camera zooms and tracked highlight boxes. */
export const BrowserFrame: React.FC<Props> = ({ t, src, imgW, imgH, visibleH = imgH, url, width, keys, highlights = [], style }) => {
  const base = width / imgW;
  const height = Math.round(visibleH * base);
  const cam = camera(t, keys);
  const s = base * cam.zoom;
  // Keep the view inside the visible part of the screenshot.
  const halfW = width / 2 / s;
  const halfH = height / 2 / s;
  const cx = Math.min(Math.max(cam.x, halfW), imgW - halfW);
  const cy = Math.min(Math.max(cam.y, halfH), visibleH - halfH);

  return (
    <div
      style={{
        width,
        borderRadius: 22,
        overflow: "hidden",
        background: COLOR.inkRaised,
        border: `1.5px solid ${COLOR.line}`,
        boxShadow: "0 40px 120px #000000c0, 0 0 0 1px #ffffff0d",
        ...style,
      }}
    >
      <div style={{ height: BAR, display: "flex", alignItems: "center", gap: 22, padding: "0 24px", borderBottom: `1px solid ${COLOR.line}` }}>
        <div style={{ display: "flex", gap: 10 }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
            <div key={c} style={{ width: 15, height: 15, borderRadius: 99, background: c }} />
          ))}
        </div>
        <div
          style={{
            flex: 1,
            height: 38,
            borderRadius: 10,
            background: COLOR.ink,
            display: "flex",
            alignItems: "center",
            padding: "0 18px",
            fontFamily: FONT_MONO,
            fontSize: 21,
            color: COLOR.muted,
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          <span style={{ color: COLOR.agent, marginRight: 10 }}>●</span>
          {url}
        </div>
      </div>
      <div style={{ position: "relative", width, height, overflow: "hidden", background: "#fff" }}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: imgW,
            height: imgH,
            transformOrigin: "0 0",
            transform: `translate(${width / 2 - cx * s}px, ${height / 2 - cy * s}px) scale(${s})`,
          }}
        >
          <Img src={staticFile(src)} style={{ width: imgW, height: imgH, display: "block" }} />
          {highlights.map((h, i) => {
            const on = ease(t, h.at, 0.35) * (h.until === undefined ? 1 : 1 - ease(t, h.until, 0.3));
            const color = h.color ?? COLOR.agent;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: h.x - 6,
                  top: h.y - 6,
                  width: h.w + 12,
                  height: h.h + 12,
                  borderRadius: 8,
                  border: `${3 / cam.zoom}px solid ${color}`,
                  boxShadow: `0 0 ${18 / cam.zoom}px ${color}`,
                  opacity: on,
                  transform: `scale(${1.15 - 0.15 * on})`,
                }}
              >
                {h.label ? (
                  <div
                    style={{
                      position: "absolute",
                      left: -3,
                      ...(h.labelAbove ? { bottom: h.h + 18 } : { top: h.h + 18 }),
                      whiteSpace: "nowrap",
                      background: color,
                      color: COLOR.ink,
                      fontFamily: FONT_MONO,
                      fontWeight: 600,
                      fontSize: 28 / s,
                      padding: `${6 / s}px ${12 / s}px`,
                      borderRadius: 8 / s,
                    }}
                  >
                    {h.label}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
