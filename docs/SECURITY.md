# Security and permissions

## Contract permissions

`AgentKeyRegistry` has **no owner and no admin**. In particular nobody, including the
deployer, can:

- mint, burn or move any token (the contract holds no assets and has no payable function)
- change fees or tax rates (there are none)
- pause, freeze or upgrade the contract (it is not a proxy)
- register, alter or revoke a key on someone else's behalf

The only state-changing functions are `registerKey` and `revokeKey`, and each acts solely
on the caller's own keys. The Agent ID token address is fixed at deployment.

## What a key registration proves

A valid registry entry means: the address that registered this Ed25519 key holds an Agent
ID right now. Combined with a valid HTTP signature, a site learns that the request was
sent by someone holding that key. It does **not** prove the agent is well behaved; sites
should rate-limit per `agentRef` and ban abusers.

## Known limitations

- **No on-chain proof of possession.** BNB Chain has no Ed25519 precompile, so the
  registry cannot check that a registrant controls the key. Someone could register a
  public key they saw in the mempool. They gain nothing (they cannot sign with it); the
  affected user generates a new key.
- **Revocation delay.** Verifiers cache registry answers for up to 60 seconds.
- **Body not signed.** The signature covers the destination host and the signature
  metadata, not the request body. All traffic must be HTTPS.
- **Replay protection depends on the nonce store.** The bundled KV store is not atomic;
  use a Durable Object where a duplicate request would be harmful.
- **On-chain linkage is public.** Anyone can see which address registered which key.
  Sites using the verifier receive only a per-site pseudonym, but the chain is open.
- **Developer Mode.** Registering requires the user to enable Developer Mode in the
  Binance App and to confirm the transaction. Nothing here bypasses that.

## Static analysis

Slither (102 detectors) reports no high or medium severity issues. Its six informational
results were reviewed and accepted: the slot mapping relies on Solidity's zero default,
`block.timestamp` is used deliberately for expiry (second-level miner drift is irrelevant
at these durations), `balanceOf(...) == 0` is an intended exact check, and `AGENT_ID` is
an immutable named as a constant. The contract has not had a professional audit.

## User safety

- The signing key is generated locally and stored at `~/.agentlane/key.json` with mode
  0600. It is never sent to any server.
- The CLI never sends transactions. It prints a call for the wallet to preview.
- No seed phrases, private wallet keys, pairing codes or API secrets are requested.
- The registry call transfers no funds and requests no token approval.

## Reporting

Please report vulnerabilities privately to the maintainers before disclosure.
