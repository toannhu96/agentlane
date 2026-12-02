# Adding an agent lane to your site

Keep your existing Turnstile check. Add one branch before it: if the request carries a
valid Agent ID signature, accept it; if it carries none, fall through to Turnstile.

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
  nonceStore, // must be shared by all instances of your app
});

if (agent.ok) {
  // agent.agentRef is a stable pseudonym for this holder on your site
} else if (agent.reason === "unsigned") {
  // run your normal Turnstile verification
} else {
  // signed but invalid: refuse (401), or 503 for "registry-unavailable"
}
```

## Checklist

- **Rate-limit per `agentRef`.** One Agent ID means one user, so limits and bans stick.
- **Refuse bad signatures; do not downgrade them** to the human lane.
- **Share the nonce store** across instances, with a TTL of at least six minutes.
- **Keep `siteSecret` private.** Changing it changes every agent's pseudonym.
- **Do not resolve or display agent names.** The verifier deliberately returns none.
- **Edge challenges are separate.** Cloudflare's firewall runs before your code, so this
  replaces a Turnstile widget check, not a managed challenge or Bot Fight Mode rule. Add
  a WAF skip rule for the endpoint if you use those.

See `apps/demo` for a complete Worker.
