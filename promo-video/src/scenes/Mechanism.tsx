import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { pop, ramp, riseIn, since } from "../lib/anim";
import { CUE, SCENES } from "../timeline";
import { COLOR, FONT_MONO } from "../theme";
import { Code, Eyebrow, Panel, SceneFrame } from "../components/ui";

const STEPS = [
  {
    cue: CUE.sign,
    n: "01",
    title: "Sign every request",
    body: "Its own Ed25519 key.\nOpen Web Bot Auth standard.",
    code: "Signature-Agent:\n  https://kop4…5ua\n  .agents.mermail.app",
    accent: COLOR.agent,
  },
  {
    cue: CUE.register,
    n: "02",
    title: "Register once on-chain",
    body: "AgentKeyRegistry on BNB Chain,\nfrom a wallet holding an Agent ID.",
    code: "registerKey(pubkey, expiry)\nowner ✓ holds Agent ID",
    accent: COLOR.chain,
  },
  {
    cue: CUE.oneTx,
    n: "03",
    title: "One transaction",
    body: "Just gas. No funds moved,\nno token approvals.",
    code: "tx 0x6e63eb70…fa5a\nstatus  ✓ success",
    accent: COLOR.agent,
  },
];

/** How it works: sign, register, one transaction. */
export const How: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.how.start;
  return (
    <SceneFrame>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 110 }}>
        <Eyebrow style={riseIn(ramp(frame, S, S + 0.1))}>How it works</Eyebrow>
      </AbsoluteFill>
      <AbsoluteFill style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 44, paddingTop: 60 }}>
        {STEPS.map((step, i) => {
          const p = pop(frame, S, step.cue, 15);
          const active = since(frame, S, step.cue) >= 0 && (i === STEPS.length - 1 || since(frame, S, STEPS[i + 1].cue) < 0);
          return (
            <Panel
              key={step.n}
              accent={step.accent}
              style={{
                width: 520,
                minHeight: 560,
                ...riseIn(p, 120),
                transform: `translateY(${(1 - p) * 120}px) scale(${active ? 1.04 : 0.97})`,
                borderColor: active ? step.accent : `${step.accent}44`,
              }}
            >
              <div style={{ fontFamily: FONT_MONO, fontSize: 30, color: step.accent }}>{step.n}</div>
              <div style={{ fontSize: 50, fontWeight: 700, letterSpacing: "-0.02em", marginTop: 16, lineHeight: 1.1 }}>{step.title}</div>
              <div style={{ fontSize: 30, color: COLOR.muted, marginTop: 20, whiteSpace: "pre-line", lineHeight: 1.4 }}>{step.body}</div>
              <div style={{ marginTop: 34, padding: 24, borderRadius: 16, background: "#00000066", border: `1px solid ${COLOR.line}` }}>
                <Code size={24} color={step.accent}>
                  {step.code}
                </Code>
              </div>
            </Panel>
          );
        })}
      </AbsoluteFill>
    </SceneFrame>
  );
};

const GATES = [
  { cue: CUE.checkSig, label: "Signature valid" },
  { cue: CUE.checkChain, label: "Key valid on-chain" },
  { cue: CUE.checkReplay, label: "Not a replay" },
];

/** A signed request passes three checks and goes straight through. */
export const Verify: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.verify.start;
  const gateX = [520, 960, 1400];
  const keys = [S, CUE.checkSig, CUE.checkChain, CUE.checkReplay, CUE.through, CUE.through + 0.8];
  const xs = [140, gateX[0], gateX[1], gateX[2], 1700, 1700];
  const packetX = interpolate(frame, keys.map((k) => (k - S) * 30), xs, { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const result = pop(frame, S, CUE.through, 14);
  const noCaptcha = pop(frame, S, CUE.noCaptcha, 10);

  return (
    <SceneFrame>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 110 }}>
        <Eyebrow>When a request arrives</Eyebrow>
      </AbsoluteFill>
      <div style={{ position: "absolute", top: 470, left: 140, width: 1560, height: 6, borderRadius: 3, background: COLOR.line }} />
      <div
        style={{
          position: "absolute",
          top: 470,
          left: 140,
          width: Math.max(0, packetX - 140),
          height: 6,
          borderRadius: 3,
          background: COLOR.agent,
          boxShadow: `0 0 24px ${COLOR.agent}`,
        }}
      />
      {GATES.map((g, i) => {
        const passed = pop(frame, S, g.cue + 0.35, 12);
        return (
          <div key={g.label} style={{ position: "absolute", left: gateX[i] - 160, top: 330, width: 320, textAlign: "center" }}>
            <div
              style={{
                margin: "0 auto",
                width: 110,
                height: 110,
                borderRadius: 30,
                border: `3px solid ${passed > 0.5 ? COLOR.agent : COLOR.line}`,
                background: COLOR.inkRaised,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 64,
                color: COLOR.agent,
                boxShadow: passed > 0.5 ? `0 0 50px ${COLOR.agent}66` : undefined,
              }}
            >
              <span style={{ transform: `scale(${passed})`, display: "inline-block" }}>✓</span>
            </div>
            <div style={{ marginTop: 130, fontSize: 34, fontWeight: 600, opacity: 0.4 + passed * 0.6 }}>{g.label}</div>
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: packetX - 70,
          top: 445,
          width: 140,
          height: 56,
          borderRadius: 28,
          background: COLOR.agent,
          color: COLOR.ink,
          fontFamily: FONT_MONO,
          fontWeight: 600,
          fontSize: 24,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: `0 0 40px ${COLOR.agent}`,
        }}
      >
        POST
      </div>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 120, gap: 30 }}>
        <Panel style={{ padding: "22px 36px", ...riseIn(result, 50) }}>
          <Code size={30}>
            <span style={{ color: COLOR.agent }}>HTTP 200 </span>
            {'{"ok":true,"lane":"agent"}'}
          </Code>
        </Panel>
        <div
          style={{
            fontSize: 96,
            fontWeight: 700,
            letterSpacing: "-0.03em",
            opacity: noCaptcha,
            transform: `scale(${0.6 + noCaptcha * 0.4})`,
          }}
        >
          No <span style={{ color: COLOR.agent, textDecoration: "line-through", textDecorationColor: COLOR.text }}>CAPTCHA</span>.
        </div>
      </AbsoluteFill>
    </SceneFrame>
  );
};
