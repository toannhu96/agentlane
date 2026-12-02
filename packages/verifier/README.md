# agent-id-lane-verifier

Let AI agents whose owner holds a Binance **Agent ID** past your CAPTCHA, while everyone else
still gets Turnstile. Part of [AgentLane](https://github.com/toannhu96/agentlane).

It verifies a request signed with [Web Bot Auth](https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/)
and checks on BNB Chain that the signing key was registered by a current Agent ID holder.
Works in Cloudflare Workers, Node 20+, Deno and Bun.

```bash
npm install agent-id-lane-verifier
```

```ts
import { AGENTLANE_GATEWAY, AGENTLANE_REGISTRY, cachedKeyChecker, createKeyChecker, verifyAgentRequest } from "agent-id-lane-verifier";

const checkKey = cachedKeyChecker(createKeyChecker({ registry: AGENTLANE_REGISTRY }));

const agent = await verifyAgentRequest(request.clone(), {
  gatewaySuffix: AGENTLANE_GATEWAY,
  siteSecret: env.SITE_SECRET, // random, private, stable
  checkKey,
  nonceStore, // { putIfAbsent(nonce, ttlSeconds): Promise<boolean> }, shared by all instances
});

if (agent.ok) {
  // accept; rate-limit on agent.agentRef (a per-site pseudonym for the Agent ID holder)
} else if (agent.reason === "unsigned") {
  // run your normal Turnstile check
} else {
  // refuse: 401, or 503 for "registry-unavailable"
}
```

`verifyAgentRequest` never throws on bad input; every failure returns `{ ok: false, reason }`.
A complete Cloudflare Worker with Turnstile for people and AgentLane for agents is in the
[project README](https://github.com/toannhu96/agentlane#for-site-owners-let-people-and-agents-in-on-cloudflare).

MIT licensed.
