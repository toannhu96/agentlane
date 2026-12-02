import { COLOR, FONT_DISPLAY } from "../../theme";
import { WORDS, cue, cueEnd, type Word } from "../timing";
import { ease, pop } from "../lib";

function slice(phrase: string, nth = 1): Word[] {
  const start = cue(phrase, nth);
  const end = cueEnd(phrase, nth);
  return WORDS.filter((w) => w.start >= start && w.end <= end);
}

/** A narration phrase as big type: each word lands exactly when it is spoken. */
export const SpokenLine: React.FC<{
  t: number;
  phrase: string;
  nth?: number;
  size: number;
  color?: string;
  accent?: Record<string, string>;
  weight?: number;
  align?: "center" | "flex-start";
}> = ({ t, phrase, nth, size, color = COLOR.text, accent = {}, weight = 700, align = "center" }) => (
  <div style={{ display: "flex", flexWrap: "wrap", justifyContent: align, gap: `0 ${size * 0.26}px`, fontFamily: FONT_DISPLAY }}>
    {slice(phrase, nth).map((w, i) => {
      // Start ahead of the word so it is fully legible at the moment it is spoken.
      const p = pop(t, w.start - 0.2, 14);
      const key = w.text.replace(/[^\w']/g, "");
      const c = accent[key];
      return (
        <span
          key={i}
          style={{
            fontSize: size,
            fontWeight: weight,
            lineHeight: 1.06,
            letterSpacing: "-0.035em",
            color: c ?? color,
            opacity: Math.min(1, p * 1.4),
            transform: `translateY(${(1 - p) * size * 0.35}px) scale(${0.92 + 0.08 * p})`,
            textShadow: c ? `0 0 ${size * 0.6}px ${c}66` : undefined,
            display: "inline-block",
          }}
        >
          {w.text}
        </span>
      );
    })}
  </div>
);

interface Page {
  words: Word[];
  start: number;
  end: number;
}

/** The URL is spoken letter by letter for the voice; captions show it as written. */
const SPOKEN_URL = ["agent", "I", "D", "dot", "mermail", "dot", "app."];

function writtenWords(words: Word[]): Word[] {
  const out: Word[] = [];
  for (let i = 0; i < words.length; i++) {
    if (SPOKEN_URL.every((s, j) => words[i + j]?.text === s)) {
      out.push({ text: "agentid.mermail.app.", start: words[i].start, end: words[i + SPOKEN_URL.length - 1].end });
      i += SPOKEN_URL.length - 1;
    } else {
      out.push(words[i]);
    }
  }
  return out;
}

/** Sentence-sized caption pages, built from the measured word times. */
const PAGES: Page[] = (() => {
  const pages: Page[] = [];
  let cur: Word[] = [];
  for (const w of writtenWords(WORDS)) {
    cur.push(w);
    if (/[.!?]$/.test(w.text) || cur.length >= 9) {
      pages.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
      cur = [];
    }
  }
  if (cur.length) pages.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
  return pages;
})();

/** Lower-third captions with the spoken word lit up, for viewers watching on mute. */
export const Captions: React.FC<{ t: number; hiddenRanges: Array<[number, number]> }> = ({ t, hiddenRanges }) => {
  if (hiddenRanges.some(([a, b]) => t >= a && t < b)) return null;
  const page = PAGES.find((p, i) => t >= p.start - 0.15 && t < (PAGES[i + 1]?.start ?? p.end + 1) - 0.15);
  if (!page || t > page.end + 0.35) return null;
  const show = ease(t, page.start - 0.15, 0.2);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 54,
        display: "flex",
        justifyContent: "center",
        opacity: show,
      }}
    >
      <div
        style={{
          maxWidth: 1500,
          padding: "14px 30px",
          borderRadius: 18,
          background: "#05070cd9",
          border: `1px solid ${COLOR.line}`,
          fontFamily: FONT_DISPLAY,
          fontSize: 40,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          textAlign: "center",
          lineHeight: 1.3,
        }}
      >
        {page.words.map((w, i) => (
          <span key={i} style={{ color: t >= w.start - 0.03 ? (t < w.end + 0.08 ? COLOR.agent : COLOR.text) : "#ffffff55" }}>
            {w.text}
            {i < page.words.length - 1 ? " " : ""}
          </span>
        ))}
      </div>
    </div>
  );
};

/** A small pill label used to annotate footage. */
export const Tag: React.FC<{ children: React.ReactNode; color?: string; p: number; style?: React.CSSProperties }> = ({
  children,
  color = COLOR.agent,
  p,
  style,
}) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 12,
      padding: "12px 22px",
      borderRadius: 999,
      background: `${color}1f`,
      border: `2px solid ${color}`,
      color,
      fontFamily: FONT_DISPLAY,
      fontWeight: 600,
      fontSize: 30,
      opacity: p,
      transform: `translateY(${(1 - p) * 16}px) scale(${0.9 + 0.1 * p})`,
      boxShadow: `0 0 30px ${color}44`,
      ...style,
    }}
  >
    {children}
  </div>
);
