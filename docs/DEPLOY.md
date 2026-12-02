# Deployment checklist

Do the [wallet check](WALLET-CHECK.md) first. Everything below assumes it passed.

You need: a wallet with a little BNB for gas, a BscScan API key, a Cloudflare account with
a domain on it, and an npm account. Keep keys in environment variables or `wrangler secret`;
never commit them.

## 1. Deploy and verify the contract

**Status:** deployed on 2026-11-26 at `0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156`
(details in `deployments/bsc.json`). Source verified on BscScan on 2026-12-02
([code](https://bscscan.com/address/0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156#code)). For a
redeploy, verify with an Etherscan API key (one key covers BNB Chain):

```bash
cd contracts && BSCSCAN_API_KEY=... npx hardhat verify --network bsc <address> 0x60b9262456de011f7d15a54cdd8c48baaa8b022f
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

## 2. Deploy the Workers (one command)

On your own computer, from the repository root, with wrangler logged in:

```bash
npx wrangler login
```

Rehearse first (no Cloudflare calls, config files left as they were):

```bash
bash scripts/deploy-cloudflare.sh <your domain> --dry-run
```

Then deploy:

```bash
bash scripts/deploy-cloudflare.sh <your domain>
```

It creates the KV namespace, writes the registry address, domain, namespace id and Turnstile
site key into the config, deploys both Workers, sets the demo's two secrets and smoke-tests
the live sites. Two things it walks you through in the dashboard, because wrangler cannot do
them:

- **Turnstile:** Turnstile > Add widget, hostname `demo.<your domain>`. Paste the site key
  and secret key when asked (the secret is read hidden and never written to disk).
- **DNS:** a proxied `AAAA` record, name `*.agents`, address `100::`. The script waits until
  the key directory answers.

The demo defaults to `demo.<your domain>`; set `DEMO_HOST=agentid.<your domain>` (any
subdomain of the zone) to use another name, and `LIVE_DEMO_HOST` to match when running
`pnpm e2e:mainnet`.

The key directory also gets a Workers Custom Domain, `agents.<your domain>`. That makes
Cloudflare issue a free certificate covering `*.agents.<your domain>`, which the zone's
Universal SSL does not (it only covers one subdomain level). It can take about 15 minutes to
become active after the first deploy.

If your domain is a subdomain of your Cloudflare zone (for example `lab.example.com` in zone
`example.com`), set `zone_name` in `apps/directory/wrangler.jsonc` to the zone first.

Then commit the config files it changed, and check the live sites end to end:

```bash
LIVE_DOMAIN=<your domain> pnpm e2e:mainnet
```

## 3. Publish the CLI

**Status:** `agent-id-lane@0.1.0` published on npm on 2026-12-01; the site libraries
`agent-id-lane-core@0.1.0` and `agent-id-lane-verifier@0.1.0` on 2026-12-02.

To publish a library update: bump `version` in its `package.json`, then from its folder run
`pnpm publish --access public` (core before verifier). The pre-publish step builds and tests.


The configure step set the CLI's defaults, so publish after it.

```bash
cd packages/cli && npm publish
```

## 4. Real round trip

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

## 5. Before submitting

- Make the GitHub repo public.
- Fill in [SUBMISSION.md](SUBMISSION.md) and submit before 2026-12-09 08:00 UTC.
- At least 30 Agent ID addresses must have called the contract during the submission period.
