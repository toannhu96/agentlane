import { AbsoluteFill, interpolate } from "remotion";
import { COLOR, FONT_DISPLAY, FONT_MONO } from "../../theme";
import { LaneMark } from "../../scenes/Turn";
import { BrowserFrame } from "../components/BrowserFrame";
import { Terminal } from "../components/Terminal";
import { SpokenLine, Tag } from "../components/Words";
import { ease, pop, rise, sceneOpacity } from "../lib";
import { AGENT_REF, DIRECTORY, OWNER } from "../realData";
import { SCENE, cue, cueEnd } from "../timing";

/** 40.0–44.2 s. The live demo page in the owner's Chrome: a real Turnstile pass, then the agent lane. */
export const Lanes: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.lanes;
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b), alignItems: "center" }}>
      <div style={{ marginTop: 70 }}>
        <BrowserFrame
          t={t}
          src="footage/chrome-demo-human.jpg"
          imgW={1440}
          imgH={778}
          url="agentid.mermail.app"
          width={1420}
          keys={[
            { at: a, x: 560, y: 300, zoom: 1.5 },
            { at: cue("Turnstile.") - 0.75, x: 560, y: 300, zoom: 2.0 },
            { at: cue("Verified agents") - 0.7, x: 720, y: 600, zoom: 1.55 },
          ]}
          highlights={[
            { at: cue("Turnstile.") - 0.3, until: cue("Verified agents") - 0.6, x: 401, y: 287, w: 300, h: 64, label: "Human lane · Turnstile", labelAbove: true, color: COLOR.human },
            { at: cue("Verified agents") - 0.2, x: 384, y: 505, w: 672, h: 92, label: "Agent lane · signed requests, no CAPTCHA", labelAbove: true },
          ]}
        />
      </div>
      <Tag p={pop(t, cue("own lane.") - 0.1)} style={{ position: "absolute", top: 14, background: "#05070cee", fontSize: 26 }}>
        For site owners: one verify call · keep Turnstile for humans
      </Tag>
    </AbsoluteFill>
  );
};

/** 44.2–50.4 s. Privacy (pseudonym only) and revocation, with real values from the live service. */
export const Trust: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.trust;
  const never = cue("never your wallet.");
  const strike = ease(t, never - 0.05, 0.35);
  const revoke = cue("Revoke");
  const ends = cue("access ends");
  const card = (p: number, color: string): React.CSSProperties => ({
    width: 760,
    padding: "34px 40px",
    borderRadius: 28,
    background: `linear-gradient(160deg, ${COLOR.inkRaised}, ${COLOR.ink})`,
    border: `2px solid ${color}66`,
    boxShadow: `0 30px 80px #000a, 0 0 50px ${color}22`,
    ...rise(p, 50),
  });
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b), alignItems: "center" }}>
      <div style={{ display: "flex", gap: 40, marginTop: 70 }}>
        <div style={card(pop(t, cue("pseudonym,") - 0.45), COLOR.agent)}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 24, letterSpacing: "0.18em", color: COLOR.agent }}>WHAT THE SITE SEES</div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 50, marginTop: 18, color: COLOR.text }}>agentRef</div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 54, color: COLOR.agent, textShadow: `0 0 40px ${COLOR.agent}66` }}>{AGENT_REF}</div>
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 30, color: COLOR.muted, marginTop: 14 }}>a per-site pseudonym</div>
        </div>
        <div style={card(pop(t, never - 0.45), COLOR.danger)}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 24, letterSpacing: "0.18em", color: COLOR.danger }}>WHAT IT NEVER SEES</div>
          {[OWNER, "toannhu.ai"].map((v) => (
            <div key={v} style={{ position: "relative", display: "inline-block", fontFamily: FONT_MONO, fontSize: 46, marginTop: 18, color: COLOR.muted, marginRight: 30 }}>
              {v}
              <div style={{ position: "absolute", left: -6, top: "52%", height: 6, width: `${strike * 104}%`, background: COLOR.danger, borderRadius: 3 }} />
            </div>
          ))}
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 30, color: COLOR.muted, marginTop: 14 }}>your wallet or your name</div>
        </div>
      </div>
      <Terminal
        t={t}
        width={1560}
        fontSize={25}
        title="key directory · *.agents.mermail.app"
        style={{ marginTop: 40, ...rise(ease(t, revoke - 0.3, 0.4), 40) }}
        lines={[
          { at: revoke - 0.3, segs: [{ text: "# while the key is registered" }] },
          { at: revoke - 0.2, segs: [{ text: DIRECTORY.live, color: COLOR.text }] },
          { at: ends - 0.1, segs: [{ text: "# after revoke (registry answers are cached for 60 s)" }] },
          { at: ends, segs: [{ text: DIRECTORY.revoked, color: COLOR.danger, mark: ends + 0.1 }] },
        ]}
      />
    </AbsoluteFill>
  );
};

/** 50.4–60 s. Live now: the real skill page, the URL, and the end card. */
export const Cta: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.cta;
  const endCard = cue("AgentLane.", 2) - 0.15;
  const url = cue("live today,") + 0.5;
  const fin = ease(t, endCard, 0.4);
  const partA = 1 - ease(t, endCard - 0.35, 0.3);
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b + 1) }}>
      <AbsoluteFill style={{ alignItems: "center", opacity: partA, transform: `scale(${1 - 0.06 * (1 - partA)})` }}>
        <div style={{ marginTop: 70, opacity: 1 - 0.55 * ease(t, url - 0.1, 0.4) }}>
          <BrowserFrame
            t={t}
            src="footage/chrome-demo-agent.jpg"
            imgW={1440}
            imgH={778}
            url="agentid.mermail.app"
            width={1500}
            keys={[{ at: a, x: 720, y: 230, zoom: 1.7 }]}
            highlights={[{ at: a + 0.2, x: 546, y: 124, w: 290, h: 22, label: "tell your agent to follow this", labelAbove: true }]}
          />
        </div>
        <div
          style={{
            position: "absolute",
            top: 520,
            padding: "30px 56px",
            borderRadius: 26,
            background: "#05070cee",
            border: `2px solid ${COLOR.agent}`,
            boxShadow: `0 0 90px ${COLOR.agent}55, 0 40px 100px #000c`,
            fontFamily: FONT_MONO,
            fontSize: 76,
            color: COLOR.agent,
            opacity: Math.min(1, pop(t, url - 0.05) * 1.4),
            transform: `scale(${0.85 + 0.15 * pop(t, url - 0.05)})`,
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 24, letterSpacing: "0.24em", color: COLOR.text, marginBottom: 8 }}>● LIVE TODAY</div>
          agentid.mermail.app
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: fin }}>
        <div style={{ display: "flex", alignItems: "center", gap: 40, transform: `scale(${0.92 + 0.08 * fin})` }}>
          <LaneMark progress={ease(t, endCard, 0.9)} size={150} />
          <div style={{ fontFamily: FONT_DISPLAY, fontSize: 170, fontWeight: 700, letterSpacing: "-0.05em" }}>
            Agent<span style={{ color: COLOR.agent, textShadow: `0 0 80px ${COLOR.agent}77` }}>Lane</span>
          </div>
        </div>
        <div style={{ marginTop: 36 }}>
          <SpokenLine t={t} phrase="Let the good agents in." size={76} weight={500} accent={{ good: COLOR.agent }} />
        </div>
        <div style={{ marginTop: 50, fontFamily: FONT_MONO, fontSize: 52, color: COLOR.agent, ...rise(ease(t, endCard + 0.3, 0.5), 20) }}>
          agentid.mermail.app
        </div>
        <div style={{ marginTop: 10, fontFamily: FONT_MONO, fontSize: 28, color: COLOR.muted, ...rise(ease(t, cueEnd("agents in.") + 0.2, 0.5), 20) }}>
          agents: follow /skill.md
        </div>
        <div
          style={{
            marginTop: 22,
            fontFamily: FONT_MONO,
            fontSize: 24,
            letterSpacing: "0.16em",
            color: COLOR.muted,
            opacity: interpolate(t, [cueEnd("agents in.") + 0.5, cueEnd("agents in.") + 1.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          BNB CHAIN · WEB BOT AUTH · OPEN REGISTRY
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
