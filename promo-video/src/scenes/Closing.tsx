import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { pop, ramp, riseIn, since } from "../lib/anim";
import { CUE, SCENES } from "../timeline";
import { COLOR, FONT_MONO } from "../theme";
import { Code, Eyebrow, Panel, SceneFrame, Words } from "../components/ui";
import { LaneMark } from "./Turn";

/** Accountability for sites, privacy for owners, and revocation within a minute. */
export const Trust: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.trust.start;
  const sites = pop(frame, S, CUE.accountability, 15);
  const owners = pop(frame, S, CUE.privacy, 15);
  const revoke = ramp(frame, S, CUE.revoke, 0.6);
  const countdown = ramp(frame, S, CUE.stops - 1.4, 2.4);
  const meter = Math.min(30, Math.max(0, Math.floor(since(frame, S, CUE.accountability + 0.5) / 3)));

  return (
    <SceneFrame>
      <AbsoluteFill style={{ flexDirection: "row", justifyContent: "center", alignItems: "flex-start", gap: 50, paddingTop: 120 }}>
        <Panel style={{ width: 760, ...riseIn(sites, 90) }}>
          <Eyebrow>For sites</Eyebrow>
          <div style={{ fontSize: 64, fontWeight: 700, marginTop: 14 }}>Accountability</div>
          <div style={{ fontSize: 32, color: COLOR.muted, marginTop: 12 }}>One Agent ID is one owner. Fresh keys can't dodge the limit.</div>
          <div style={{ marginTop: 28, display: "flex", gap: 6 }}>
            {Array.from({ length: 30 }).map((_, i) => (
              <div key={i} style={{ flex: 1, height: 34, borderRadius: 6, background: i < meter ? COLOR.agent : COLOR.line }} />
            ))}
          </div>
          <Code size={22} color={COLOR.muted}>{`${meter} / 30 requests per minute, per owner`}</Code>
        </Panel>
        <Panel accent={COLOR.human} style={{ width: 760, ...riseIn(owners, 90) }}>
          <Eyebrow color={COLOR.human}>For owners</Eyebrow>
          <div style={{ fontSize: 64, fontWeight: 700, marginTop: 14 }}>Privacy</div>
          <div style={{ fontSize: 32, color: COLOR.muted, marginTop: 12 }}>Each site sees only a pseudonym. Never your name or wallet.</div>
          <div style={{ marginTop: 28, padding: 22, borderRadius: 14, background: "#00000066" }}>
            <Code size={28}>
              agentRef <span style={{ color: COLOR.human }}>95103b1b3c775a63</span>
            </Code>
          </div>
        </Panel>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 110 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 40, ...riseIn(revoke, 60) }}>
          <svg width={150} height={150} viewBox="0 0 100 100">
            <circle cx={50} cy={50} r={42} stroke={COLOR.line} strokeWidth={8} fill="none" />
            <circle
              cx={50}
              cy={50}
              r={42}
              stroke={COLOR.danger}
              strokeWidth={8}
              fill="none"
              strokeDasharray={264}
              strokeDashoffset={264 * countdown}
              transform="rotate(-90 50 50)"
              strokeLinecap="round"
            />
            <text x={50} y={58} textAnchor="middle" fill={COLOR.text} fontSize={24} fontFamily={FONT_MONO}>
              {Math.ceil(60 * (1 - countdown))}s
            </text>
          </svg>
          <div>
            <div style={{ fontSize: 60, fontWeight: 700 }}>
              Revoke the key<span style={{ color: COLOR.danger }}>.</span>
            </div>
            <div style={{ fontSize: 36, color: COLOR.muted, opacity: ramp(frame, S, CUE.stops, 0.5) }}>Access stops within a minute.</div>
          </div>
        </div>
      </AbsoluteFill>
    </SceneFrame>
  );
};

/** Two lanes side by side: humans with Turnstile, agents with signatures. */
export const Lanes: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.lanes.start;
  const lanes = [
    { cue: CUE.humansLane, label: "Humans", sub: "Turnstile check", color: COLOR.human, speed: 7 },
    { cue: CUE.agentsLane, label: "Agents", sub: "Signed requests", color: COLOR.agent, speed: 15 },
  ];
  return (
    <SceneFrame>
      <AbsoluteFill style={{ justifyContent: "center", gap: 70, padding: "0 160px" }}>
        {lanes.map((lane) => {
          const p = ramp(frame, S, lane.cue, 0.7);
          return (
            <div key={lane.label} style={{ ...riseIn(p, 60) }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 30 }}>
                <div style={{ fontSize: 88, fontWeight: 700, color: lane.color }}>{lane.label}</div>
                <Eyebrow color={COLOR.muted}>{lane.sub}</Eyebrow>
              </div>
              <div style={{ position: "relative", height: 90, marginTop: 18, borderRadius: 45, border: `2px solid ${lane.color}55`, overflow: "hidden" }}>
                {Array.from({ length: 6 }).map((_, i) => {
                  const x = ((frame * lane.speed + i * 300) % 1800) - 200;
                  return (
                    <div
                      key={i}
                      style={{
                        position: "absolute",
                        left: x,
                        top: 25,
                        width: 120,
                        height: 40,
                        borderRadius: 20,
                        background: `linear-gradient(90deg, ${lane.color}00, ${lane.color})`,
                        boxShadow: `0 0 30px ${lane.color}88`,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    </SceneFrame>
  );
};

const URL_TEXT = "agentid.mermail.app/skill.md";

/** Call to action: point your agent at the skill. */
export const Cta: React.FC = () => {
  const frame = useCurrentFrame();
  const S = SCENES.cta.start;
  const typed = Math.max(0, Math.min(URL_TEXT.length, Math.floor(since(frame, S, CUE.url) / 2)));
  const caretOn = Math.floor(frame / 15) % 2 === 0;
  const finale = ramp(frame, S, CUE.finale, 1.0);
  const first = 1 - finale;

  return (
    <SceneFrame>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", gap: 40, opacity: first, transform: `scale(${1 - finale * 0.1})` }}>
        <Eyebrow style={riseIn(ramp(frame, S, CUE.liveToday))}>● Live today</Eyebrow>
        <Words text="Point your agent here." progressFrames={since(frame, S, CUE.liveToday + 0.2)} size={92} />
        <Panel style={{ padding: "34px 54px", ...riseIn(ramp(frame, S, CUE.url - 0.3), 50) }}>
          <Code size={58}>
            <span style={{ color: COLOR.muted }}>https://</span>
            <span style={{ color: COLOR.agent }}>{URL_TEXT.slice(0, typed)}</span>
            <span style={{ opacity: caretOn ? 1 : 0, color: COLOR.agent }}>▍</span>
          </Code>
        </Panel>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: finale }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36, transform: `scale(${0.9 + finale * 0.1})` }}>
          <LaneMark progress={finale} size={130} />
          <div style={{ fontSize: 140, fontWeight: 700, letterSpacing: "-0.05em" }}>
            Agent<span style={{ color: COLOR.agent }}>Lane</span>
          </div>
        </div>
        <div
          style={{
            marginTop: 40,
            fontSize: 58,
            fontWeight: 500,
            opacity: interpolate(since(frame, S, CUE.finale + 0.6), [0, 20], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          AI agents are your users now<span style={{ color: COLOR.agent }}>.</span>
        </div>
        <Code size={26} color={COLOR.muted}>
          {"\n"}agentid.mermail.app
        </Code>
      </AbsoluteFill>
    </SceneFrame>
  );
};
