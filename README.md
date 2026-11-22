# AgentLane

A verified lane for AI agents. Sites keep their CAPTCHA for unknown traffic and let
through agents that prove an **Agent ID** holder stands behind them.

Agent ID is one per user and cannot be transferred, so a site can rate-limit or ban an
agent and have it stick. AgentLane connects that identity to
[Web Bot Auth](https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/),
the HTTP request-signing scheme Cloudflare uses for verified bots.

## How it works

1. An agent creates an Ed25519 key locally and registers the public key in
   `AgentKeyRegistry` on BNB Chain. The contract only accepts callers that hold an Agent ID.
2. The agent signs each web request with that key.
3. The site verifies the signature and asks the registry whether the key is valid. If so,
   it skips the Turnstile check. Unsigned traffic gets Turnstile as before.

## Layout

| Path | What |
| --- | --- |
| `contracts/` | `AgentKeyRegistry.sol`, tests, deploy script (Hardhat) |
| `packages/core/` | Key encoding and registry client |
| `packages/verifier/` | `verifyAgentRequest` for site owners |
| `packages/cli/` | `agentlane` command line tool for agents |
| `apps/directory/` | Worker serving each key's Web Bot Auth directory |
| `apps/demo/` | Worker with a form that accepts Turnstile or an agent signature |
| `skill/` | Agent skill wrapping the CLI and the Agentic Wallet |
| `docs/` | [Security and permissions](docs/SECURITY.md), [site integration](docs/INTEGRATION.md) |

## Develop

```bash
pnpm install
```

```bash
pnpm test
```

Read-only check against the real Agent ID token (sends nothing):

```bash
cd contracts && BSC_LIVE=1 npx hardhat test test/live.test.js
```

### Full-stack end-to-end test

Starts a local chain, a mock Agent ID token, the real registry and both Workers, then
drives them through the built CLI and curl. Needs no accounts or keys.

```bash
pnpm e2e
```

It checks eleven things, among them: an unsigned request is asked for Turnstile, a signed
request from a registered key passes without it, a replayed signature is refused, a
revoked key is refused, and an address without an Agent ID cannot register.

### Library-level end-to-end test

```bash
cd contracts && npx hardhat node
```

In a second terminal:

```bash
cd contracts && npx hardhat run scripts/deploy-local.js --network localhost
```

Then, with the printed addresses:

```bash
cd packages/cli && E2E_RPC=http://127.0.0.1:8545 E2E_REGISTRY=<registry> E2E_HOLDER=<holder> npx vitest run test/e2e.local.test.ts
```

## Deploy

1. Contract (BNB Chain mainnet; the Agent ID token does not exist on testnet):

   ```bash
   cd contracts && DEPLOYER_PRIVATE_KEY=... BSCSCAN_API_KEY=... npx hardhat run scripts/deploy.js --network bsc
   ```

2. Put the deployed address and your domain in `apps/*/wrangler.jsonc` and
   `packages/cli/src/config.ts`.
3. Directory gateway: add a proxied wildcard DNS record for `*.agents.<your domain>`, then
   `pnpm --filter @agentlane/directory run deploy`.
4. Demo: create the KV namespace, set the `TURNSTILE_SECRET_KEY` and `SITE_SECRET`
   secrets with `wrangler secret put`, then `pnpm --filter @agentlane/demo run deploy`.

## Before deploying

Run the [wallet check](docs/WALLET-CHECK.md) to confirm an Agentic Wallet can register.

## Status and limits

- Replaces a Turnstile widget check on sites that opt in. It does not bypass protection
  on sites that have not, and it cannot skip Cloudflare edge challenges.
- Registration requires Developer Mode in the Binance App and the user's confirmation.
- Not audited. See [docs/SECURITY.md](docs/SECURITY.md).

MIT licensed.
