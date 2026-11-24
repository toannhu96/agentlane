# Wallet check

Run this once, on your own computer, before the registry contract is deployed. It confirms
the two things AgentLane depends on:

1. Your Agent ID sits on your Agentic Wallet address.
2. Your Agentic Wallet accepts a custom contract call in Developer Mode.

Nothing here sends a transaction or spends anything.

## Steps

**1. In the Binance App**

- Wallet > homepage banner > Agent ID: claim one if you have not.
- Agentic Wallet management page > Settings: enable Developer Mode.

**2. Install the wallet skill and sign in**

```bash
npx skills add binance/binance-skills-hub/skills/binance-web3/binance-agentic-wallet
```

Follow its sign-in prompt in your terminal.

**3. Confirm Developer Mode**

```bash
baw wallet settings --json
```

Good result: `devMode.enabled` is `true` and `devMode.expiresAt` is in the future.

**4. Get your wallet address**

```bash
baw wallet address --json
```

Copy the BNB Smart Chain address (starts with `0x`).

**5. Check the Agent ID**

```bash
git clone https://github.com/toannhu96/agentlane && cd agentlane && pnpm install && pnpm --filter agent-id-lane build
```

```bash
node packages/cli/dist/cli.js wallet-check --from <your address>
```

Good result: `Address 0x... holds an Agent ID.`

**6. Preview a custom contract call**

Step 5 prints a `baw contract-call preview ...` command. Run it exactly as printed.

Good result: JSON containing a `requestId` and no error. **Do not run `execute`.** The call
is a harmless read of your own Agent ID balance; previewing it is enough.

**7. Report back**

Share the output of steps 3, 5 and 6. They contain no secrets. Never share pairing codes,
QR codes, seed phrases or anything from the App's backup screens.

## If something fails

| Result | Meaning | What to do |
| --- | --- | --- |
| `devMode.enabled` is `false` | Developer Mode is off or has expired | Enable it again in the App |
| `does NOT hold an Agent ID` | The Agent ID is on another address, or not claimed | Stop. The registration design has to change |
| Preview returns an error or no `requestId` | The wallet refused the call | Stop and share the error text |
