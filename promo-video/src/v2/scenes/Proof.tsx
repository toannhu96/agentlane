import { AbsoluteFill } from "remotion";
import { COLOR, FONT_MONO } from "../../theme";
import { BrowserFrame } from "../components/BrowserFrame";
import { Terminal } from "../components/Terminal";
import { SpokenLine, Tag } from "../components/Words";
import { ease, pop, rise, sceneOpacity } from "../lib";
import { SIGN, SIGNED_FETCH, TX, UNSIGNED } from "../realData";
import { SCENE, cue } from "../timing";

const Kicker: React.FC<{ t: number; at: number; n: string; text: string }> = ({ t, at, n, text }) => (
  <div style={{ position: "absolute", top: 40, left: 64, fontFamily: FONT_MONO, fontSize: 24, letterSpacing: "0.2em", color: COLOR.agent, textTransform: "uppercase", ...rise(ease(t, at, 0.4), 12) }}>
    <span style={{ color: COLOR.muted }}>{n} · </span>
    {text}
  </div>
);

/** 21.2–29.2 s. The real registration transaction on BscScan, captured in the owner's Chrome. */
export const Register: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.register;
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b), alignItems: "center" }}>
      <Kicker t={t} at={a} n="01" text="Register once, on-chain" />
      <div style={{ marginTop: 92 }}>
        <BrowserFrame
          t={t}
          src="footage/chrome-bscscan-tx.jpg"
          imgW={1440}
          imgH={778}
          visibleH={690}
          url={`bscscan.com/tx/${TX.hash}`}
          width={1500}
          keys={[
            { at: a, x: 720, y: 330, zoom: 1.0 },
            { at: cue("Agent ID") - 0.8, x: 340, y: 300, zoom: 2.3 },
            { at: cue("one transaction") - 0.6, x: 420, y: 305, zoom: 2.0 },
            { at: cue("BNB Chain,") - 0.75, x: 560, y: 400, zoom: 2.1 },
            { at: cue("registers"), x: 720, y: 360, zoom: 1.2 },
          ]}
          highlights={[
            { at: cue("Agent ID") - 0.25, until: cue("one transaction") - 0.3, x: 126, y: 286, w: 76, h: 26, label: "Agent ID holder", labelAbove: true },
            { at: cue("one transaction") - 0.25, until: cue("BNB Chain,") - 0.4, x: 205, y: 286, w: 380, h: 26, label: "registerKey() → AgentLane registry", labelAbove: true },
            { at: cue("BNB Chain,") - 0.2, x: 393, y: 390, w: 80, h: 28, label: `Success · block ${TX.block}`, labelAbove: true },
          ]}
        />
      </div>
      <Tag p={pop(t, cue("Agent ID") - 0.3)} color={COLOR.chain} style={{ position: "absolute", top: 30, right: 64, fontSize: 26, background: "#05070cee" }}>
        Agent ID = an on-chain identity for AI agents
      </Tag>
      <div style={{ position: "absolute", bottom: 150, display: "flex", gap: 24 }}>
        <Tag p={pop(t, cue("signing key.") - 0.3)} style={{ background: "#05070cee" }}>Signing key {TX.key}</Tag>
        <Tag p={pop(t, cue("Just gas.") - 0.25)} color={COLOR.chain} style={{ background: "#05070cee" }}>
          Value 0 BNB · just gas
        </Tag>
      </div>
    </AbsoluteFill>
  );
};

/** 29.2–34.1 s. Real `agentlane sign` output: the Web Bot Auth headers on every request. */
export const Signed: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.signed;
  const out = cue("every request");
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b), alignItems: "center" }}>
      <Kicker t={t} at={a} n="02" text="Sign every request" />
      <Terminal
        t={t}
        width={1780}
        fontSize={34}
        style={{ marginTop: 120, ...rise(ease(t, a, 0.4), 30) }}
        lines={[
          { at: a + 0.15, cmd: true, segs: [{ text: SIGN.cmd }] },
          { at: out, segs: [{ text: SIGN.agent }] },
          { at: out + 0.08, segs: [{ text: SIGN.inputHead }] },
          { at: out + 0.12, segs: [{ text: SIGN.inputMid }, { text: SIGN.tag, color: COLOR.agent, mark: cue("Web Bot Auth") - 0.2 }] },
          {
            at: out + 0.18,
            segs: [
              { text: "Signature:", color: COLOR.agent, mark: cue("signed,") - 0.2 },
              { text: SIGN.signature.slice("Signature:".length) },
            ],
          },
        ]}
      />
      <Tag p={pop(t, cue("Web Bot Auth") - 0.3)} style={{ position: "absolute", bottom: 160 }}>
        Web Bot Auth · built on HTTP Message Signatures (RFC 9421)
      </Tag>
    </AbsoluteFill>
  );
};

/** 34.1–40.0 s. Real responses from the live site: unsigned gets 403, signed agent gets 200. */
export const Verify: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SCENE.verify;
  const status = cue("Status");
  const noCaptcha = cue("No CAPTCHA.");
  return (
    <AbsoluteFill style={{ opacity: sceneOpacity(t, a, b), alignItems: "center" }}>
      <Kicker t={t} at={a} n="03" text="The site verifies" />
      <div style={{ display: "flex", gap: 36, marginTop: 120, alignItems: "flex-start" }}>
        <div style={{ width: 880, opacity: 0.5 + 0.5 * (1 - ease(t, status, 0.4)) }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 64, fontWeight: 600, color: COLOR.danger, marginBottom: 18, ...rise(ease(t, a + 1.5, 0.3), 20) }}>
            403 · blocked
          </div>
          <Terminal
            t={t}
            width={880}
            fontSize={29}
            accent={COLOR.danger}
            title="unsigned request"
            style={rise(ease(t, a, 0.4), 30)}
            lines={[
              { at: a + 0.1, cmd: true, segs: [{ text: UNSIGNED.cmd }] },
              { at: a + 1.4, segs: [{ text: UNSIGNED.status, color: COLOR.danger }] },
              { at: a + 1.45, segs: [{ text: UNSIGNED.body }] },
            ]}
          />
        </div>
        <div style={{ width: 880, transform: `scale(${1 + 0.03 * ease(t, status, 0.4)})` }}>
          <div style={{ fontFamily: FONT_MONO, fontSize: 64, fontWeight: 600, color: COLOR.agent, marginBottom: 18, textShadow: `0 0 40px ${COLOR.agent}66`, ...rise(ease(t, status - 0.2, 0.3), 20) }}>
            200 · agent lane
          </div>
          <Terminal
            t={t}
            width={880}
            fontSize={29}
            title="signed by your agent"
            style={rise(ease(t, a + 0.2, 0.4), 30)}
            lines={[
              { at: a + 0.25, cmd: true, segs: [{ text: SIGNED_FETCH.cmd }] },
              { at: status - 0.15, segs: [{ text: SIGNED_FETCH.status, color: COLOR.agent }] },
              {
                at: status - 0.1,
                segs: [
                  { text: '{"ok":true,' },
                  { text: '"lane":"agent"', color: COLOR.agent, mark: status + 0.1 },
                  { text: ',"agentRef":"95103b1b3c775a63"}' },
                ],
              },
            ]}
          />
        </div>
      </div>
      <div style={{ display: "flex", gap: 22, marginTop: 40 }}>
        <Tag p={pop(t, cue("signature,") - 0.3)}>✓ Signature valid</Tag>
        <Tag p={pop(t, cue("key on chain.") - 0.3)}>✓ Key valid on BNB Chain</Tag>
        <Tag p={pop(t, cue("Status") - 0.3)}>✓ Not a replay</Tag>
      </div>
      <div style={{ position: "absolute", bottom: 70, left: 0, right: 0, opacity: ease(t, noCaptcha - 0.35, 0.15) * (1 - ease(t, b - 0.4, 0.2)) }}>
        <SpokenLine t={t} phrase="No CAPTCHA." size={130} accent={{ CAPTCHA: COLOR.agent }} />
      </div>
    </AbsoluteFill>
  );
};
