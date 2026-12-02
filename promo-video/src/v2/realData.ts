// Strings captured from the live production product on 2026-12-01 (see footage/terminal.json, footage/sign.txt).
// Nothing here is invented; shortened values are marked with an ellipsis.

export const DEMO_URL = "https://agentid.mermail.app/api/submit";

export const UNSIGNED = {
  cmd: `curl -si -X POST -d message=hello ${DEMO_URL}`,
  status: "HTTP/2 403",
  body: '{"ok":false,"error":"Complete the Turnstile check, or sign the request with a registered Agent ID key."}',
};

// The CLI's package is agent-id-lane (bin "agentlane"); commands are shown the way the site and skill tell users to run them.
export const SIGNED_FETCH = {
  cmd: `npx agent-id-lane fetch ${DEMO_URL} -d "message=hello"`,
  status: "HTTP 200",
  body: '{"ok":true,"lane":"agent","agentRef":"95103b1b3c775a63"}',
};

export const SIGN = {
  cmd: `npx agent-id-lane sign ${DEMO_URL}`,
  agent: 'Signature-Agent: sig1="https://kop4kiualupsioxrojennkbznnvkimdwzgqgfc3xakuxopuct5ua.agents.mermail.app"',
  inputHead: 'Signature-Input: sig1=("@authority" "signature-agent";key="sig1");created=1796134191;',
  inputMid: 'keyid="nukOMZGLsPQgIN-KN_N4OpbdnW79QoH8MVvVenh52dY";alg="ed25519";expires=1796134251;nonce="wz3ANSfn…",',
  tag: 'tag="web-bot-auth"',
  signature: "Signature: sig1=:VC182bxUegw2Vo17K81i0Tv52ruJ4mgYp3v1iQCfS23lYUYlTFw0iIFt/S1rs/Wo9fakzDehqioUOwKhB7FIAw==:",
};

export const STATUS = {
  cmd: "agentlane status",
  lines: [
    "Public key: 0x539fc522805d1f243af17248d6a8396b6aa43076c9a0628b7702a9773e829f68",
    "On-chain: valid, owner 0x93dA22ad82990C9d523254865E9D73BC6138BB47",
    "Expires: 2026-12-04T08:38:04.000Z",
  ],
};

export const DIRECTORY = {
  cmd: "curl https://kop4…5ua.agents.mermail.app/.well-known/http-message-signatures-directory",
  live: '{"keys":[{"kty":"OKP","crv":"Ed25519","x":"U5_FIoBdHyQ68XJI1qg5a2qkMHbJoGKLdwKpdz6Cn2g","use":"sig",…}]}',
  revoked: "Key not registered, expired or revoked",
};

/** What an automated client really gets from BscScan (curl -sI, 2026-12-01). */
export const BLOCKED = {
  cmd: "curl -sI https://bscscan.com/tx/0x6e63eb70…91afa5a",
  status: "HTTP/2 403",
  header: "cf-mitigated: challenge",
};

export const TX = {
  hash: "0x6e63eb70e7bc79f96f5fb2f5fca9772af832220af70b25c84739f36c691afa5a",
  block: "136055869",
  key: "0x539fc522…829f68",
};

export const AGENT_REF = "95103b1b3c775a63";
export const OWNER = "0x93dA22ad…6138BB47";

export const STAT = {
  headline: "79×",
  detail: "+7,851% year over year",
  label: "Traffic from AI agents & agentic browsers",
  source: "Source: HUMAN Security, 2026 State of AI Traffic & Cyberthreat Benchmark Report (2025 data)",
};
