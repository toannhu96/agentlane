import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { pop, ramp, riseIn, since } from "../lib/anim";
import { CUE, SCENES } from "../timeline";
import { COLOR, FONT_MONO } from "../theme";
import { Eyebrow, Panel, SceneFrame, Words } from "../components/ui";

const STAMPS = [
  { label: "CAPTCHA", cue: CUE.captcha, x: -520, rot: -8 },
  { label: "BLOCKED", cue: CUE.blocks, x: 0, rot: 5 },
  { label: "DEAD END", cue: CUE.deadEnds, x: 520, rot: -4 },
];

/** Websites treat agents like attackers; good agents get stuck while bad bots rotate IPs. */
export const ProblemScene: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.problem.start;
  const split = ramp(frame, S, CUE.stuck, 0.8);
  const stampsOut = 1 - split;

  return (
    <SceneFrame>
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 150, gap: 20 }}>
        <Eyebrow color={COLOR.danger} style={riseIn(ramp(frame, S, CUE.attacker - 0.3))}>
          The problem
        </Eyebrow>
        <Words
          text="Websites treat every agent like an attacker."
          progressFrames={since(frame, S, CUE.attacker)}
          size={78}
          highlight={{ attacker: COLOR.danger }}
          stagger={2}
        />
      </AbsoluteFill>

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: stampsOut }}>
        {STAMPS.map((s) => {
          const p = pop(frame, S, s.cue, 9);
          const scale = interpolate(p, [0, 1], [2.6, 1]);
          return (
            <div
              key={s.label}
              style={{
                position: "absolute",
                top: 560,
                transform: `translateX(${s.x}px) rotate(${s.rot}deg) scale(${scale})`,
                opacity: Math.min(1, p * 1.5),
                border: `6px solid ${COLOR.danger}`,
                color: COLOR.danger,
                padding: "16px 40px",
                borderRadius: 16,
                fontSize: 72,
                fontWeight: 700,
                letterSpacing: "0.08em",
                boxShadow: `0 0 50px ${COLOR.danger}55, inset 0 0 30px ${COLOR.danger}33`,
                background: `${COLOR.ink}cc`,
              }}
            >
              {s.label}
            </div>
          );
        })}
      </AbsoluteFill>

      <AbsoluteFill style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 70, paddingTop: 220, opacity: split }}>
        <GoodAgentStuck progress={split} frame={frame} />
        <BadBotsRotate frame={frame} start={S} />
      </AbsoluteFill>
    </SceneFrame>
  );
};

const GoodAgentStuck: React.FC<{ progress: number; frame: number }> = ({ progress, frame }) => {
  const spin = (frame * 9) % 360;
  return (
    <Panel accent={COLOR.agent} style={{ width: 680, ...riseIn(progress, 80) }}>
      <Eyebrow>Good agent</Eyebrow>
      <div style={{ fontSize: 46, fontWeight: 700, marginTop: 18 }}>Booking your flight…</div>
      <div
        style={{
          marginTop: 30,
          display: "flex",
          alignItems: "center",
          gap: 22,
          padding: "22px 26px",
          borderRadius: 16,
          border: `2px dashed ${COLOR.muted}`,
          fontFamily: FONT_MONO,
          fontSize: 28,
          color: COLOR.muted,
        }}
      >
        <div
          style={{
            width: 34,
            height: 34,
            borderRadius: 99,
            border: `4px solid ${COLOR.line}`,
            borderTopColor: COLOR.human,
            transform: `rotate(${spin}deg)`,
          }}
        />
        Verify you are human
      </div>
      <div style={{ marginTop: 26, fontSize: 34, color: COLOR.human, fontWeight: 600 }}>Stuck.</div>
    </Panel>
  );
};

const BadBotsRotate: React.FC<{ frame: number; start: number }> = ({ frame, start }) => {
  const enter = ramp(frame, start, CUE.bots - 0.6, 0.8);
  const tick = Math.max(0, Math.floor(since(frame, start, CUE.bots) / 4));
  const ip = (n: number) => `203.0.113.${(n * 37 + 11) % 254}`;
  return (
    <Panel accent={COLOR.danger} style={{ width: 680, ...riseIn(enter, 80) }}>
      <Eyebrow color={COLOR.danger}>Bad bots</Eyebrow>
      <div style={{ fontSize: 46, fontWeight: 700, marginTop: 18 }}>Rotate IPs. Keep going.</div>
      <div style={{ marginTop: 30, fontFamily: FONT_MONO, fontSize: 30, lineHeight: 1.6 }}>
        {[0, 1, 2].map((row) => (
          <div key={row} style={{ color: row === 0 ? COLOR.danger : COLOR.muted, opacity: 1 - row * 0.3 }}>
            ↻ {ip(tick + row)}
          </div>
        ))}
      </div>
    </Panel>
  );
};
