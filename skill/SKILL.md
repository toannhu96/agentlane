---
name: agentlane
description: Register a request-signing key against the user's Agent ID and send signed web requests, so sites that support AgentLane accept the agent without a CAPTCHA. Use when a site says it accepts Agent ID signed requests, or the user asks to set up, check, rotate or revoke their AgentLane key.
---

# AgentLane

AgentLane lets a site recognise requests from an agent whose owner holds an Agent ID.
You sign each request with a local Ed25519 key (the Web Bot Auth standard). The key is
bound to the user's Agent ID by one transaction on BNB Chain.

It only works on sites that have opted in. It does not get around CAPTCHAs or bot
protection anywhere else, and you must not try to use it that way.

## Rules you must follow

- Never run `baw contract-call execute` until you have shown the user the preview output
  (`parsedTx`, `risks`, and `authorityChanges` when present) and they have said yes in
  this conversation. One confirmation covers one transaction.
- Never ask for, read or transmit seed phrases, private keys, pairing codes or API
  secrets. The file `~/.agentlane/key.json` stays on this machine; never print or upload it.
- The registry call moves no funds and grants no token approval. If a preview shows a
  non-zero value, a token transfer or an approval, stop and tell the user.
- Do not use AgentLane to find out who owns a wallet or which wallet belongs to a name.

## Set up (once)

1. Check the wallet: `baw wallet settings --json`. `devMode.enabled` must be `true`.
   If it is not, ask the user to enable Developer Mode in the Binance App
   (Agentic Wallet management page, Settings). You cannot enable it for them.
2. Create the key: `npx agentlane init`
3. Get the wallet address: `baw wallet address --json` (BNB Smart Chain address).
4. Build the registration: `npx agentlane register --ttl 7d --from <address>`
   This prints a `baw contract-call preview ...` command. It does not send anything.
5. Run the printed preview command. Show the user the parsed call and risks.
6. After the user confirms, run `baw contract-call execute --requestId <id> --json`.
   If the status is `PENDING_CONFIRMATION`, ask them to approve it in the Binance App.
7. Check: `npx agentlane status` should report `On-chain: valid`.

## Send a signed request

```bash
npx agentlane fetch https://site.example/api/form -d "message=hello"
```

Add `-X`, `-H "Name: value"` as needed. The signature covers the destination host, not
the body. If the response is 401 with `key-not-valid`, run `npx agentlane status`; the
key has probably expired and needs registering again.

## Rotate or revoke

- Keys expire (30 days at most). To renew, run `npx agentlane init --force` and repeat
  steps 4 to 7. Two keys may be live at once, so the old one keeps working until it expires.
- If the machine or key file may be compromised: `npx agentlane revoke --from <address>`,
  then preview, confirm with the user, and execute as above.
