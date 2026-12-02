import { AbsoluteFill, interpolate } from "remotion";
import { COLOR, FONT_DISPLAY, FONT_MONO } from "../../theme";
import { LaneMark } from "../../scenes/Turn";
import { BrowserFrame } from "../components/BrowserFrame";
import { Terminal } from "../components/Terminal";
import { SpokenLine, Tag } from "../components/Words";
import { ease, pop, rise, sceneOpacity } from "../lib";
import { BLOCKED, STAT, UNSIGNED } from "../realData";
import { MUSIC_DROP, SCENE, cue, cueEnd } from "../timing";

const shake = (t: number, at: number, amount = 14) =>
  t >= at && t < at + 0.45 ? Math.sin((t - at) * 90) * amount * (1 - (t - at) / 0.45) : 0;

/** 0–3.6 s. What an automated agent really gets from BscScan: a Cloudflare challenge and a 403. */
export const Hook: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.hook;
  const wall = cue("wall.");
  const red = interpolate(t, [wall, wall + 0.06, wall + 0.6], [0, 0.16, 0.04], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b), alignItems: "center" }}>
      <div style={{ marginTop: 50, transform: `translateX(${shake(t, wall)}px)` }}>
        <BrowserFrame
          t={t}
          src="footage/agent-blocked.png"
          imgW={2880}
          imgH={1620}
          visibleH={760}
          url="bscscan.com/tx/0x6e63eb70e7bc…f36c691afa5a"
          width={1500}
          keys={[
            { at: 0, x: 1440, y: 380, zoom: 1.0 },
            { at: 0.3, x: 1440, y: 440, zoom: 1.2 },
          ]}
          highlights={[{ at: 0.9, x: 536, y: 368, w: 1790, h: 172, color: COLOR.danger }]}
        />
      </div>
      <Terminal
        t={t}
        width={760}
        fontSize={30}
        accent={COLOR.danger}
        title="what your agent gets"
        style={{ position: "absolute", right: 150, top: 470, ...rise(ease(t, 0.7, 0.35), 30) }}
        lines={[
          { at: 0.7, segs: [{ text: BLOCKED.cmd, color: COLOR.muted }] },
          { at: 1.4, segs: [{ text: BLOCKED.status, color: COLOR.danger, mark: wall - 0.1 }] },
          { at: 1.5, segs: [{ text: BLOCKED.header, color: COLOR.danger }] },
        ]}
      />
      <AbsoluteFill style={{ background: COLOR.danger, opacity: red, mixBlendMode: "screen" }} />
      <div style={{ position: "absolute", bottom: 90, left: 0, right: 0 }}>
        <SpokenLine t={t} phrase="Your AI agent just hit a wall." size={96} accent={{ wall: COLOR.danger }} />
      </div>
    </AbsoluteFill>
  );
};

const Icon: React.FC<{ kind: "book" | "buy" | "form"; color: string }> = ({ kind, color }) => (
  <svg width={84} height={84} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
    {kind === "book" ? <path d="M2 16l20-8-4 10-6-3-3 4v-5l9-6-11 5z" /> : null}
    {kind === "buy" ? (
      <>
        <path d="M3 4h2l2.5 11h10.5l2-8H6.5" />
        <circle cx="9" cy="19" r="1.4" />
        <circle cx="17" cy="19" r="1.4" />
      </>
    ) : null}
    {kind === "form" ? (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 8h8M8 12h8M8 16h5" />
      </>
    ) : null}
  </svg>
);

/** 3.6–16.9 s. Why now: a sourced statistic, what agents do, and how the web treats them. */
export const WhyNow: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.why;
  const partB = cue("They book,");
  const partC = cue("Agents are users");
  const partD = cue("But the web");
  const count = Math.round(
    interpolate(t, [cue("grew"), cue("eighty") + 0.1], [1, 79], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: (x) => 1 - Math.pow(1 - x, 3),
    }),
  );
  const tasks: Array<{ word: string; label: string; kind: "book" | "buy" | "form" }> = [
    { word: "book,", label: "Book", kind: "book" },
    { word: "buy,", label: "Buy", kind: "buy" },
    { word: "fill out forms,", label: "Fill out forms", kind: "form" },
  ];
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b) }}>
      <AbsoluteFill style={{ opacity: sceneOpacity(t, a, partB - 0.2, 0.2), justifyContent: "center", alignItems: "center", fontFamily: FONT_DISPLAY }}>
        <div style={{ fontSize: 44, color: COLOR.muted, fontWeight: 500, ...rise(ease(t, cue("Traffic"), 0.4)) }}>{STAT.label}</div>
        <div
          style={{
            fontSize: 330,
            fontWeight: 700,
            letterSpacing: "-0.06em",
            lineHeight: 1,
            color: COLOR.agent,
            textShadow: `0 0 120px ${COLOR.agent}66`,
            opacity: ease(t, cue("grew") - 0.1, 0.3),
          }}
        >
          {count}×
        </div>
        <div style={{ fontSize: 52, fontWeight: 600, ...rise(ease(t, cue("in a single year"), 0.4)) }}>
          in a single year <span style={{ color: COLOR.muted, fontWeight: 500 }}>({STAT.detail})</span>
        </div>
        <div style={{ position: "absolute", bottom: 64, maxWidth: 1500, textAlign: "center", fontFamily: FONT_MONO, fontSize: 28, color: COLOR.muted, opacity: ease(t, cue("grew"), 0.5) }}>
          {STAT.source}
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ opacity: sceneOpacity(t, partB - 0.2, partC - 0.2, 0.2), justifyContent: "center", alignItems: "center", gap: 60 }}>
        <div style={{ display: "flex", gap: 40 }}>
          {tasks.map((task) => {
            const p = pop(t, cue(task.word) - 0.3, 12);
            return (
              <div
                key={task.label}
                style={{
                  width: 500,
                  height: 380,
                  borderRadius: 32,
                  background: `linear-gradient(160deg, ${COLOR.inkRaised}, ${COLOR.ink})`,
                  border: `2px solid ${COLOR.agent}66`,
                  boxShadow: `0 30px 80px #000a, 0 0 50px ${COLOR.agent}22`,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 26,
                  opacity: Math.min(1, p * 1.5),
                  transform: `translateY(${(1 - p) * 80}px) scale(${0.85 + 0.15 * p})`,
                }}
              >
                <Icon kind={task.kind} color={COLOR.agent} />
                <div style={{ fontFamily: FONT_DISPLAY, fontSize: 58, fontWeight: 700 }}>{task.label}</div>
              </div>
            );
          })}
        </div>
        <SpokenLine t={t} phrase="for real people." size={72} weight={500} color={COLOR.muted} />
      </AbsoluteFill>

      <AbsoluteFill style={{ opacity: sceneOpacity(t, partC - 0.2, partD - 0.15, 0.15), justifyContent: "center" }}>
        <SpokenLine t={t} phrase="Agents are users now." size={168} accent={{ users: COLOR.agent }} />
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          opacity: sceneOpacity(t, partD - 0.15, b, 0.15),
          alignItems: "center",
          paddingTop: 150,
          gap: 60,
          transform: `translateX(${shake(t, cue("attackers."), 10)}px)`,
        }}
      >
        <SpokenLine t={t} phrase="But the web still treats them like attackers." size={82} accent={{ attackers: COLOR.danger }} />
        <Terminal
          t={t}
          width={1400}
          fontSize={30}
          accent={COLOR.danger}
          title="an agent, without AgentLane"
          lines={[
            { at: cue("still"), segs: [{ text: UNSIGNED.status, color: COLOR.danger }] },
            { at: cue("still") + 0.08, segs: [{ text: UNSIGNED.body }] },
          ]}
          style={rise(ease(t, cue("still") - 0.1, 0.4), 40)}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** 16.9–21.2 s. Brand reveal on the music drop. */
export const Reveal: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.reveal;
  const word = "AgentLane";
  const flash = interpolate(t, [MUSIC_DROP, MUSIC_DROP + 0.05, MUSIC_DROP + 0.4], [0, 0.1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b), justifyContent: "center", alignItems: "center" }}>
      <LaneMark progress={ease(t, a + 0.1, 0.9)} size={190} />
      <div style={{ display: "flex", marginTop: 36, fontFamily: FONT_DISPLAY }}>
        {word.split("").map((ch, i) => {
          const p = pop(t, cue("AgentLane.") - 0.4 + i * 0.025, 12);
          return (
            <span
              key={i}
              style={{
                fontSize: 210,
                fontWeight: 700,
                letterSpacing: "-0.05em",
                display: "inline-block",
                color: i >= 5 ? COLOR.agent : COLOR.text,
                textShadow: i >= 5 ? `0 0 80px ${COLOR.agent}88` : undefined,
                opacity: Math.min(1, p * 1.5),
                transform: `translateY(${(1 - p) * 90}px)`,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      <div style={{ marginTop: 26 }}>
        <SpokenLine t={t} phrase="The fast lane for verified AI agents." size={62} weight={500} accent={{ fast: COLOR.agent, lane: COLOR.agent }} />
      </div>
      <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />
      <Tag p={ease(t, cueEnd("verified AI agents.") - 0.2, 0.4) * (1 - ease(t, b - 0.45, 0.25))} style={{ position: "absolute", bottom: 120 }}>
        Live on BNB Chain · open Web Bot Auth standard
      </Tag>
    </AbsoluteFill>
  );
};
