# AgentLane

A verified lane for AI agents. Sites keep their CAPTCHA for unknown traffic and let
through agents that prove an **Agent ID** holder stands behind them.

Agent ID is one per user and cannot be transferred, so a site can rate-limit or ban an
agent and have it stick. AgentLane connects that identity to
[Web Bot Auth](https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/),
the HTTP request-signing scheme Cloudflare uses for verified bots.

## Deployment

`AgentKeyRegistry` is live on BNB Smart Chain at
[`0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156`](https://bscscan.com/address/0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156).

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

Read-only checks against the real Agent ID token on BNB Chain, including a simulated
registration by a real holder (sends nothing):

```bash
cd contracts && BSC_LIVE=1 npx hardhat test test/live.test.js test/mainnet-sim.test.js
```

### Full-stack end-to-end test

Starts a local chain, a mock Agent ID token, the real registry and both Workers, then
drives them through the built CLI and curl. Needs no accounts or keys.

```bash
pnpm e2e
```

It checks twelve things, among them: an unsigned request is asked for Turnstile, a signed
request from a registered key passes without it, a replayed signature is refused, a
revoked key is refused, and an address without an Agent ID cannot register.

### End-to-end test against BNB Chain mainnet

Runs both Workers and the CLI against the deployed registry and public BNB Chain RPCs.
Read-only: calls a real Agent ID holder would make are simulated, nothing is sent.

```bash
pnpm e2e:mainnet
```

It also runs daily in GitHub Actions (`Mainnet e2e` workflow).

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

Follow the [deployment checklist](docs/DEPLOY.md). `scripts/configure.mjs` writes the
deployed registry address and your domain into every file that needs them.

## Before deploying

Run the [wallet check](docs/WALLET-CHECK.md) to confirm an Agentic Wallet can register.

## Status and limits

- Replaces a Turnstile widget check on sites that opt in. It does not bypass protection
  on sites that have not, and it cannot skip Cloudflare edge challenges.
- Registration requires Developer Mode in the Binance App and the user's confirmation.
- Not audited. See [docs/SECURITY.md](docs/SECURITY.md).

MIT licensed.
