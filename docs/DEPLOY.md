# Deployment checklist

Do the [wallet check](WALLET-CHECK.md) first. Everything below assumes it passed.

You need: a wallet with a little BNB for gas, a BscScan API key, a Cloudflare account with
a domain on it, and an npm account. Keep keys in environment variables or `wrangler secret`;
never commit them.

## 1. Deploy and verify the contract

**Status:** deployed on 2026-11-26 at `0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156`
(details in `deployments/bsc.json`). Source verification on BscScan is still to do:

```bash
cd contracts && BSCSCAN_API_KEY=... npx hardhat verify --network bsc 0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156 0x60b9262456de011f7d15a54cdd8c48baaa8b022f
```

Check the live contract matches this repository and behaves correctly (read-only):

```bash
cd contracts && BSC_LIVE=1 REGISTRY_ADDRESS=0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156 npx hardhat test test/mainnet-sim.test.js
```

The steps below are kept for redeploying.


The Agent ID token exists only on BNB Chain mainnet, so there is no testnet step.

```bash
cd contracts && BSC_LIVE=1 npx hardhat test test/mainnet-sim.test.js
```

Rehearse the deployment first. This sends nothing and prints the BNB the real one needs:

```bash
cd contracts && DEPLOY_DRY_RUN=1 npx hardhat run scripts/deploy.js
```

```bash
cd contracts && DEPLOYER_PRIVATE_KEY=... BSCSCAN_API_KEY=... npx hardhat run scripts/deploy.js --network bsc
```

Note the printed address and check the source shows as verified on BscScan.

## 2. Create the demo's KV namespace

```bash
cd apps/demo && npx wrangler kv namespace create NONCES
```

Note the printed namespace id.

## 3. Write the address, domain and namespace id into the project

```bash
node scripts/configure.mjs <registry address> <your domain> --kv <namespace id>
```

```bash
node scripts/configure.mjs --check
```

If your domain is a subdomain of your Cloudflare zone, set `zone_name` in
`apps/directory/wrangler.jsonc` to the zone itself afterwards.

## 4. DNS

In Cloudflare DNS add a proxied record for `*.agents.<your domain>` (type `AAAA`, value
`100::`). The Worker route answers it; the address is never used.

## 5. Turnstile

Create a Turnstile widget for the demo's hostname. Put the site key in
`apps/demo/wrangler.jsonc` (`TURNSTILE_SITE_KEY`). Then set the two secrets:

```bash
cd apps/demo && npx wrangler secret put TURNSTILE_SECRET_KEY
```

```bash
cd apps/demo && npx wrangler secret put SITE_SECRET
```

Use a long random value for `SITE_SECRET`, for example from `openssl rand -hex 32`.

## 6. Deploy the Workers

```bash
pnpm --filter @agentlane/directory run deploy
```

```bash
pnpm --filter @agentlane/demo run deploy
```

## 7. Publish the CLI

The configure step set the CLI's defaults, so publish after it.

```bash
cd packages/cli && npm publish
```

## 8. Real round trip

With your own Agentic Wallet, follow `skill/SKILL.md`: `init`, `register`, confirm in the
wallet, then:

```bash
npx agent-id-lane status
```

```bash
npx agent-id-lane fetch https://<demo host>/api/submit -d "message=hello"
```

Expect `On-chain: valid` and a response with `"lane":"agent"`. Check the registration
transaction on BscScan comes from your Agent ID address. Then `revoke` and confirm the same
fetch is refused within a minute.

## 9. Before submitting

- Make the GitHub repo public.
- Fill in [SUBMISSION.md](SUBMISSION.md) and submit before 2026-12-09 08:00 UTC.
- At least 30 Agent ID addresses must have called the contract during the submission period.
