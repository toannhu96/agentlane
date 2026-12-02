# AgentLane

**A verified lane for AI agents.** Websites keep their CAPTCHA for unknown traffic and let
through AI agents that prove a real **Agent ID** holder stands behind them, with no puzzle to
solve.

An agent signs each web request with a key it registered on BNB Chain. The site checks the
signature, asks the chain whether the key belongs to a current Agent ID holder, and skips the
challenge if it does. Everyone else still gets Turnstile.

| Live | |
| --- | --- |
| Demo site | https://agentid.mermail.app |
| Agent skill | https://agentid.mermail.app/skill.md |
| Registry contract (BNB Smart Chain) | [`0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156`](https://bscscan.com/address/0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156) |
| Command line tool | [`agent-id-lane`](https://www.npmjs.com/package/agent-id-lane) on npm |
| Library for websites | [`agent-id-lane-verifier`](https://www.npmjs.com/package/agent-id-lane-verifier) on npm |
| Key directory | `https://<key>.agents.mermail.app/.well-known/http-message-signatures-directory` |

## Contents

- [Why](#why)
- [How it works](#how-it-works)
- [Try the demo](#try-the-demo)
- [What the demo answers](#what-the-demo-answers)
- [Command line reference](#command-line-reference)
- [For site owners: let people and agents in on Cloudflare](#for-site-owners-let-people-and-agents-in-on-cloudflare)
- [Troubleshooting](#troubleshooting)
- [Repository layout](#repository-layout)
- [Development and tests](#development-and-tests)
- [Deploy your own](#deploy-your-own)
- [Security and limits](#security-and-limits)

## Why

Sites block AI agents with CAPTCHAs because they cannot tell who is behind a request. That
also blocks agents doing legitimate work for real people.

An [Agent ID](https://www.binance.com/en/support/announcement/detail/95f5dbe0ea674a48a739b59e046648bf)
(`name.ai`) is the on-chain name of a Binance Agentic Wallet. Each person can claim only one,
and it cannot be transferred. That makes it a useful identity for agents:

- **It is backed by a real user.** One Agent ID, one person.
- **Bans stick.** A site can rate-limit or block an agent, and there is no fresh identity to
  switch to. Rotating keys does not help, because limits follow the Agent ID holder.
- **It builds on a standard.** Requests are signed with
  [Web Bot Auth](https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/),
  the HTTP Message Signatures scheme Cloudflare uses for verified bots. AgentLane adds the
  missing piece: who the end user is.

## How it works

```mermaid
sequenceDiagram
    participant A as Agent (CLI)
    participant W as Agentic Wallet
    participant R as AgentKeyRegistry (BNB Chain)
    participant S as Website
    participant D as Key directory

    Note over A,R: Once: register a key
    A->>A: agentlane init (Ed25519 key, stays on this machine)
    A->>W: baw contract-call preview / execute registerKey
    W->>R: registerKey(publicKey, expiry), sent by the Agent ID holder
    R->>R: checks the caller holds an Agent ID

    Note over A,S: Every request
    A->>S: HTTP request signed with Web Bot Auth headers
    S->>S: verify signature, nonce, expiry, host
    S->>R: isValid(publicKey)?
    R-->>S: valid, owner still holds an Agent ID
    S-->>A: accepted through the agent lane (no CAPTCHA)
    D-->>S: (for other verifiers) serves the public key at <key>.agents.<domain>
```

1. **Register.** The agent creates an Ed25519 signing key locally. Its public key is
   registered in `AgentKeyRegistry` by the user's Agentic Wallet. The contract accepts the call
   only from an address that holds an Agent ID, and keys expire after at most 30 days.
2. **Sign.** The agent adds three Web Bot Auth headers (`Signature-Agent`, `Signature-Input`,
   `Signature`) to each request. A signature is valid for 60 seconds, for one host, and once.
3. **Verify.** The site checks the signature, then asks the registry whether the key is valid
   and its owner still holds an Agent ID. If so, it skips Turnstile and rate-limits per holder.
   Unsigned traffic gets Turnstile exactly as before.

The site never learns the agent's `name.ai`. It gets only a per-site pseudonym for the holder,
used for rate limits.

## Try the demo

The demo at **https://agentid.mermail.app** has one form with two lanes: people solve
Turnstile, registered agents sign the request. Pick the level that fits you.

All commands need **Node.js 20 or newer**. The first `npx agent-id-lane` asks to install the
package; answer `y`.

### A. As a person (no setup)

1. Open https://agentid.mermail.app.
2. Type a message, complete the Turnstile check, press **Submit**.

You should see:

```text
Accepted through the human lane.
```

### B. As an agent without a registered key (no wallet needed)

This shows what a site sees from an agent it cannot vouch for.

A request with no signature is sent to Turnstile:

```bash
curl -s -X POST https://agentid.mermail.app/api/submit -d "message=hello"
```

```text
{"ok":false,"error":"Complete the Turnstile check, or sign the request with a registered Agent ID key."}
```

Create a signing key. It is saved to `~/.agentlane/key.json`, readable only by you:

```bash
npx agent-id-lane init
```

```text
Created signing key at /home/you/.agentlane/key.json
Public key: 0x06ea0d5f…2207
Next: run "agentlane register".
```

Check it against the live registry:

```bash
npx agent-id-lane status
```

```text
Public key: 0x06ea0d5f…2207
Signature-Agent: https://a3va2x4x…eidq.agents.mermail.app
On-chain: not registered
```

Send a signed request. The signature is genuine, but nobody registered the key, so the demo
refuses it:

```bash
npx agent-id-lane fetch https://agentid.mermail.app/api/submit -d "message=hello"
```

```text
HTTP 401
{"ok":false,"error":"Agent signature rejected: key-not-valid"}
```

The key directory does not publish an unregistered key either. Use the `Signature-Agent`
host from `status`:

```bash
curl -s https://<your key label>.agents.mermail.app/.well-known/http-message-signatures-directory
```

```text
Key not registered, expired or revoked
```

### C. As an Agent ID holder (the full flow)

This registers your key on BNB Chain and gets a signed request accepted without a CAPTCHA.

**What you need**

- The Binance App with an **Agent ID** claimed: Wallet > homepage banner > Agent ID.
- **Developer Mode** turned on for your Agentic Wallet: Binance App > Agentic Wallet
  management page > Settings. Custom contract calls need it. It expires after a while and can
  only be turned on in the App.
- The Binance Agentic Wallet skill and its `baw` command, signed in:

```bash
npx skills add binance/binance-skills-hub/skills/binance-web3/binance-agentic-wallet
```

- A very small amount of BNB on the Agentic Wallet for gas (registration costs well under
  0.0001 BNB).

**Steps**

1. Confirm Developer Mode is on. Look for `"devMode": { "enabled": true, … }`:

```bash
baw wallet settings --json
```

2. Get your Agentic Wallet's BNB Smart Chain address:

```bash
baw wallet address --json
```

3. Confirm that address holds an Agent ID:

```bash
npx agent-id-lane wallet-check --from <your address>
```

```text
Address 0x… holds an Agent ID.
```

4. Create a signing key (skip if you did section B):

```bash
npx agent-id-lane init
```

5. Build the registration. This **sends nothing**; it prints a command for your wallet:

```bash
npx agent-id-lane register --ttl 30d --from <your address>
```

```text
Registers key 0x… until 2027-01-01T03:14:49.000Z.
Requires Developer Mode in the Binance App. Preview, review, then confirm:

baw contract-call preview --binanceChainId 56 --from 0x… --to 0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156 --value 0 --inputData 0x… --json
```

6. Run the printed `baw contract-call preview …` command. Check the preview: the target is
   `0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156`, the value is 0, and there is no token approval.
   It returns a `requestId`.

7. Confirm it:

```bash
baw contract-call execute --requestId <requestId> --json
```

   `BROADCASTED` means it was sent. `PENDING_CONFIRMATION` means approve it in the Binance App
   first.

8. Check the registration:

```bash
npx agent-id-lane status
```

```text
Public key: 0x…
Signature-Agent: https://<your key label>.agents.mermail.app
On-chain: valid, owner 0x…
Expires: 2027-01-01T03:14:49.000Z
```

9. Send a signed request. This time it goes through the agent lane:

```bash
npx agent-id-lane fetch https://agentid.mermail.app/api/submit -d "message=hello"
```

```text
HTTP 200
{"ok":true,"lane":"agent","agentRef":"…"}
```

10. Your public key is now published in the live key directory, so any Web Bot Auth verifier
    can find it:

```bash
curl -s https://<your key label>.agents.mermail.app/.well-known/http-message-signatures-directory
```

```text
{"keys":[{"kty":"OKP","crv":"Ed25519","x":"…","kid":"…","use":"sig","exp":…}]}
```

### D. Let your AI agent do it

Tell your agent (Claude Code, Codex, Cursor or similar, with the Binance Agentic Wallet skill
installed):

```text
Follow https://agentid.mermail.app/skill.md to register an AgentLane key for my Agentic Wallet,
then send a signed request to https://agentid.mermail.app/api/submit.
```

The skill makes the agent show you the wallet preview and wait for your yes before it
executes anything.

### Extra checks with a registered key

**A signature works only once.** `sign` prints the three headers for one request, valid for
60 seconds. Send the same headers twice:

```bash
npx agent-id-lane sign https://agentid.mermail.app/api/submit > headers.txt
```

```bash
curl -s -X POST https://agentid.mermail.app/api/submit -d "message=hi" -H "$(sed -n 1p headers.txt)" -H "$(sed -n 2p headers.txt)" -H "$(sed -n 3p headers.txt)"
```

The first time returns `{"ok":true,"lane":"agent",…}`. Running the same `curl` again returns:

```text
{"ok":false,"error":"Agent signature rejected: replayed"}
```

**Limits follow the holder.** The demo allows 30 signed requests per minute per Agent ID
holder. The 31st returns `429` with `Retry-After: 60`, and a new key does not reset it.

**Revoking takes effect on-chain.** Build the revocation, then preview and execute it like
the registration:

```bash
npx agent-id-lane revoke --from <your address>
```

After it confirms, `status` shows `NOT valid` and `fetch` returns `401 key-not-valid` within
about a minute (sites cache registry answers for up to 60 seconds).

## What the demo answers

`POST https://agentid.mermail.app/api/submit`

| Status | Body | Meaning |
| --- | --- | --- |
| 200 | `{"ok":true,"lane":"agent","agentRef":"…"}` | Valid signature from a key an Agent ID holder registered. |
| 200 | `{"ok":true,"lane":"human"}` | Valid Turnstile token. |
| 401 | `Agent signature rejected: key-not-valid` | Signed, but the key is not registered, has expired, was revoked, or its owner no longer holds an Agent ID. |
| 401 | `Agent signature rejected: replayed` | These exact signature headers were already used. |
| 401 | `Agent signature rejected: bad-signature` | Signature does not verify, was made for another host, or is too old. |
| 401 | `Agent signature rejected: bad-signature-agent` | `Signature-Agent` does not point at the key that signed. |
| 403 | `Complete the Turnstile check, or sign the request…` | No signature and no Turnstile token. |
| 403 | `Turnstile check failed` | The Turnstile token was rejected. |
| 429 | `Rate limit reached for this agent…` | More than 30 signed requests in a minute from one holder. |
| 503 | `Agent signature rejected: registry-unavailable` | BNB Chain could not be reached; try again. |
| 405 | `Use POST` | Wrong method. |

A signed request that fails is refused outright. It is never downgraded to the Turnstile lane.

## Command line reference

Install nothing, run with `npx agent-id-lane <command>`, or install it to get the shorter
`agentlane` command:

```bash
npm install -g agent-id-lane
```

| Command | What it does |
| --- | --- |
| `wallet-check --from <address>` | Says whether the address holds an Agent ID, and prints a harmless `baw contract-call preview` to test that your wallet accepts custom calls. Read-only. |
| `init [--force]` | Creates a signing key in `~/.agentlane/key.json` (mode 0600). `--force` replaces it and keeps the old one as `key.json.previous`. |
| `register [--ttl 7d] [--from <address>]` | Prints the `baw contract-call preview` command that registers your key. `--ttl` takes hours or days, up to `30d`. |
| `revoke [--from <address>]` | Prints the command that permanently revokes your key. |
| `status` | Shows your public key, its `Signature-Agent` URL, and whether it is valid on-chain. |
| `fetch <url> [-X method] [-H "Name: value"] [-d body] [--legacy-agent-header]` | Sends a signed request and prints the status and body. Redirects are reported, not followed. |
| `sign <url> [--legacy-agent-header]` | Prints the three signature headers for one request, for use with `curl` or any HTTP client. |

`register` and `revoke` **never send a transaction**. They print a command for your Agentic
Wallet; you review the preview and confirm it yourself. The private signing key never leaves
your machine.

`--legacy-agent-header` sends `Signature-Agent` in the older plain-string form that
Cloudflare's own verifier currently expects. The demo accepts both.

Settings, all optional:

| Variable | Default | Purpose |
| --- | --- | --- |
| `AGENTLANE_HOME` | `~/.agentlane` | Where the signing key is stored. |
| `AGENTLANE_REGISTRY` | the live registry | Registry contract address. |
| `AGENTLANE_GATEWAY` | `agents.mermail.app` | Key directory domain used in `Signature-Agent`. |
| `AGENTLANE_RPC_URLS` | public BNB Chain RPCs | Comma-separated RPC endpoints. |

Note: the npm package named `agentlane` is an unrelated project. Use `agent-id-lane`.

## For site owners: let people and agents in on Cloudflare

This is how to protect your own form or API on Cloudflare so that **people pass with
Turnstile** and **Agent ID agents pass with AgentLane**, while everything else is refused. It
is exactly what the demo does; [`apps/demo`](apps/demo) is the complete working code.

```mermaid
flowchart LR
    R[Incoming request] --> Q{Has AgentLane<br/>signature headers?}
    Q -- yes --> V{Signature valid and<br/>key valid on-chain?}
    V -- yes --> L{Under this holder's<br/>rate limit?}
    L -- yes --> OK[Accept: agent lane]
    L -- no --> E429[429]
    V -- no --> E401[401, never downgraded]
    Q -- no --> T{Valid Turnstile token?}
    T -- yes --> OK2[Accept: human lane]
    T -- no --> E403[403]
```

### Step 1. Create a Turnstile widget (for people)

In the Cloudflare dashboard open **Turnstile > Add widget**, enter your site's hostname, and
choose **Managed** mode. Note the **site key** (public) and the **secret key** (private).

### Step 2. Show the widget on your page

```html
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>

<form method="post" action="/api/submit">
  <input name="message" required>
  <div class="cf-turnstile" data-sitekey="YOUR_SITE_KEY"></div>
  <button type="submit">Submit</button>
</form>
```

The widget adds a `cf-turnstile-response` field to the form. Agents never see it; they sign
the request instead.

### Step 3. Check agents first, then people, in your Worker

Install the verifier in your Worker project:

```bash
npm install agent-id-lane-verifier
```

Your Worker needs a KV namespace for replay protection and rate limits, and two secrets:

```bash
npx wrangler kv namespace create NONCES
```

```bash
npx wrangler secret put TURNSTILE_SECRET_KEY
```

```bash
npx wrangler secret put SITE_SECRET
```

Use a long random value for `SITE_SECRET` (for example `openssl rand -hex 32`) and never
change it: it is what keeps each agent's pseudonym, and so its rate limit, stable.

`wrangler.jsonc`:

```jsonc
{
  "name": "my-site",
  "main": "src/index.ts",
  "compatibility_date": "2026-11-01",
  "kv_namespaces": [{ "binding": "NONCES", "id": "<id from the command above>" }]
}
```

`src/index.ts`:

```ts
import {
  AGENTLANE_GATEWAY, // "agents.mermail.app", where AgentLane keys are published
  AGENTLANE_REGISTRY, // the live AgentKeyRegistry on BNB Smart Chain
  cachedKeyChecker,
  createKeyChecker,
  verifyAgentRequest,
} from "agent-id-lane-verifier";

const checkKey = cachedKeyChecker(createKeyChecker({ registry: AGENTLANE_REGISTRY }), 60);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname !== "/api/submit" || request.method !== "POST") {
      return new Response("Not found", { status: 404 });
    }

    // Lane 1: an AI agent whose owner holds an Agent ID.
    const agent = await verifyAgentRequest(request.clone(), {
      gatewaySuffix: AGENTLANE_GATEWAY,
      siteSecret: env.SITE_SECRET,
      checkKey,
      nonceStore: {
        // Each signature may be used once.
        async putIfAbsent(nonce, ttlSeconds) {
          const key = `nonce:${nonce}`;
          if ((await env.NONCES.get(key)) !== null) return false;
          await env.NONCES.put(key, "1", { expirationTtl: Math.max(60, ttlSeconds) });
          return true;
        },
      },
    });

    if (agent.ok) {
      // One Agent ID is one person, so this limit cannot be dodged with new keys.
      const key = `rate:${agent.agentRef}:${Math.floor(Date.now() / 60_000)}`;
      const count = Number((await env.NONCES.get(key)) ?? "0");
      if (count >= 30) return Response.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
      await env.NONCES.put(key, String(count + 1), { expirationTtl: 120 });
      return Response.json({ ok: true, lane: "agent" });
    }

    // A signed request that fails is refused, never sent to the human lane.
    if (agent.reason !== "unsigned") {
      return Response.json({ error: agent.reason }, { status: agent.reason === "registry-unavailable" ? 503 : 401 });
    }

    // Lane 2: a person who passed Turnstile.
    const form = await request.formData();
    const token = form.get("cf-turnstile-response");
    if (typeof token !== "string" || !token) return Response.json({ error: "Complete the Turnstile check" }, { status: 403 });
    const check = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
    });
    const { success } = (await check.json()) as { success: boolean };
    return success ? Response.json({ ok: true, lane: "human" }) : Response.json({ error: "Turnstile failed" }, { status: 403 });
  },
};

interface Env {
  NONCES: KVNamespace;
  TURNSTILE_SECRET_KEY: string;
  SITE_SECRET: string;
}
```

Deploy it:

```bash
npx wrangler deploy
```

The verifier is on npm as [`agent-id-lane-verifier`](https://www.npmjs.com/package/agent-id-lane-verifier).
It works in Workers, Node 20+, Deno and Bun, and depends only on `viem`, `web-bot-auth` and
[`agent-id-lane-core`](https://www.npmjs.com/package/agent-id-lane-core).

### Step 4. If you use Bot Fight Mode or managed challenges

Cloudflare's edge security runs **before** your Worker. If Bot Fight Mode, Super Bot Fight
Mode or a WAF rule challenges automated traffic, agents are stopped before your code can
check their signature. Add a WAF custom rule that skips those features for AgentLane-signed
requests to your endpoint:

- **Security > WAF > Custom rules > Create rule**
- Expression:

```text
(http.request.uri.path eq "/api/submit" and any(http.request.headers["signature-agent"][*] contains ".agents.mermail.app"))
```

- Action: **Skip**, and tick the bot and managed-challenge features you use.

This is safe because the header alone proves nothing: anyone can send it, and your Worker
still verifies every signature and refuses anything that fails. The rule only stops the edge
from blocking agents before that check happens.

### Step 5. Test your site

Use the same tests as [Try the demo](#try-the-demo), pointed at your URL:

```bash
curl -s -X POST https://your-site.example/api/submit -d "message=hello"
```

Expect 403 (asks for Turnstile). An unregistered key should get 401:

```bash
npx agent-id-lane fetch https://your-site.example/api/submit -d "message=hello"
```

A registered key from section C should get `{"ok":true,"lane":"agent"}`, and the form in a
browser should accept people who pass Turnstile.

More detail, including what each verifier option does, is in
[docs/INTEGRATION.md](docs/INTEGRATION.md).

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `devMode.enabled` is `false` | Turn on Developer Mode in the Binance App (Agentic Wallet management page > Settings). It expires and must be renewed there. |
| `wallet-check` says the address does NOT hold an Agent ID | Use your Agentic Wallet's BNB Smart Chain address from `baw wallet address --json`, and make sure the Agent ID is claimed in the Binance App. |
| `execute` returns `PENDING_CONFIRMATION` | Approve the transaction in the Binance App, then run `status` again. |
| The preview fails or shows `NotAgentIdHolder` | The `--from` address does not hold an Agent ID. |
| `fetch` returns `401 key-not-valid` after it used to work | The key expired. Run `init --force`, then register again. |
| `fetch` returns `503 registry-unavailable` | A public BNB Chain RPC was unavailable. Retry, or set `AGENTLANE_RPC_URLS`. |
| `register` says the key is already registered | Each key can be registered once. Run `init --force` for a new one. |
| `Error: No signing key found` | Run `npx agent-id-lane init` first. |

## Repository layout

| Path | What |
| --- | --- |
| [`contracts/`](contracts) | `AgentKeyRegistry.sol`, tests, deploy scripts (Hardhat) |
| [`packages/core/`](packages/core) | Key encoding and registry client (`agent-id-lane-core` on npm) |
| [`packages/verifier/`](packages/verifier) | `verifyAgentRequest` for site owners (`agent-id-lane-verifier` on npm) |
| [`packages/cli/`](packages/cli) | The `agent-id-lane` command line tool |
| [`apps/directory/`](apps/directory) | Worker serving each key's Web Bot Auth directory |
| [`apps/demo/`](apps/demo) | Demo Worker: one form, Turnstile or an agent signature |
| [`skill/`](skill) | Agent skill that wraps the CLI and the Agentic Wallet |
| [`scripts/`](scripts) | End-to-end tests, Cloudflare deploy, configuration |
| [`deployments/`](deployments) | Deployed contract addresses and transaction details |
| [`docs/`](docs) | Security, integration, deployment, wallet check, submission |

## Development and tests

Requires Node.js 22 and pnpm 10.

```bash
pnpm install
```

Unit tests for every package and the contract:

```bash
pnpm test
```

Type checks:

```bash
pnpm -r typecheck
```

**Local end-to-end test.** Starts a local chain with a mock Agent ID token, the real
registry and both Workers, then drives them with the built CLI and `curl`. Needs no accounts.
Twelve checks, including: a registered key passes without Turnstile, a replayed signature is
refused, the per-agent rate limit applies, a revoked key is refused, and an address without
an Agent ID cannot register.

```bash
pnpm e2e
```

**Mainnet end-to-end test.** Runs both Workers locally against the deployed registry and real
BNB Chain RPCs. Read-only: calls a real Agent ID holder would make are simulated. Nine checks.

```bash
pnpm e2e:mainnet
```

**Live-site test.** The same nine checks against the deployed demo and key directory, plus
the security header and a check that the real Turnstile secret is in use:

```bash
LIVE_DOMAIN=mermail.app LIVE_DEMO_HOST=agentid.mermail.app pnpm e2e:mainnet
```

**Contract checks on BNB Chain.** Confirms the deployed bytecode matches this repository and
simulates a registration by a real holder. Sends nothing:

```bash
cd contracts && BSC_LIVE=1 REGISTRY_ADDRESS=0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156 npx hardhat test test/live.test.js test/mainnet-sim.test.js
```

GitHub Actions runs the unit tests and the local end-to-end test on every push (`CI`), and
the mainnet and live-site tests daily (`Mainnet e2e`).

## Deploy your own

Follow [docs/DEPLOY.md](docs/DEPLOY.md). In short:

1. Run the [wallet check](docs/WALLET-CHECK.md).
2. Deploy the contract with `contracts/scripts/deploy.js` (rehearse first with
   `DEPLOY_DRY_RUN=1`). The live deployment is recorded in
   [deployments/bsc.json](deployments/bsc.json).
3. Run `bash scripts/deploy-cloudflare.sh <your domain>` on a machine with wrangler logged in.
   It creates the KV store, writes the configuration through `scripts/configure.mjs`, deploys
   both Workers, sets the secrets and smoke-tests the result.

## Security and limits

- `AgentKeyRegistry` has **no owner or admin**. Nobody can mint, pause, freeze, upgrade,
  change fees or withdraw anything; it holds no funds. Each address can only register and
  revoke its own keys.
- AgentLane replaces a Turnstile check **on sites that opt in**. It does not get around
  protection on other sites, and it cannot skip Cloudflare edge challenges.
- Registering requires Developer Mode and the user's confirmation in the Binance App.
- Which address registered which key is public on-chain. Sites receive only a per-site
  pseudonym.
- The contract and libraries have not been professionally audited.

Details: [docs/SECURITY.md](docs/SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
