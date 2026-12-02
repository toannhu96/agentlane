# Hackathon submission draft

Edit before submitting. Items marked TODO need values that exist only after deployment.

- **Project name:** AgentLane
- **Website:** https://agentid.mermail.app
- **Source:** https://github.com/toannhu96/agentlane (must be public at submission)
- **Contract (BNB Chain):** `AgentKeyRegistry` at `0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156`
  (https://bscscan.com/address/0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156#code), source verified on BscScan
- **Reward address:** TODO

## One-line description

A verified lane for AI agents: sites keep their CAPTCHA for unknown traffic and let through
agents whose owner holds an Agent ID.

## The problem

Websites block AI agents with CAPTCHAs because they cannot tell who stands behind a request.
Blocking everything automated also blocks legitimate agents acting for real users.

## How Agent ID is used

Agent ID is the core of the product, not a gate in front of it.

1. An agent creates a request-signing key and registers it in `AgentKeyRegistry`. The
   contract accepts the call only from an address that holds an Agent ID.
2. The agent signs each web request with that key, using the Web Bot Auth standard
   (HTTP Message Signatures, the scheme Cloudflare uses for verified bots).
3. A site verifies the signature and asks the registry whether the key belongs to a current
   Agent ID holder. If so, it skips the CAPTCHA.

Because an Agent ID is one per user and cannot be transferred, a site can rate-limit or ban
an agent and it stays banned: there is no fresh identity to switch to. The registry checks
the holder's Agent ID on every lookup, so a key stops working the moment the holder no
longer has one.

## Against the judging criteria

- **Agent ID application depth:** every on-chain action and every accepted web request
  depends on holding an Agent ID. Without it nothing in the product works.
- **Practicality and feasibility:** sites add one branch before their existing Turnstile
  check; agents run three commands. It builds on an existing standard instead of a new one.
- **Product completion:** contract, verifier library, command line tool (`agent-id-lane` on
  npm), key directory gateway, demo site (https://agentid.mermail.app) and agent skill are
  live. Verified live on 2026-12-01: an Agent ID holder registered a key from a Binance
  Agentic Wallet, the key directory served it, and the demo accepted a request signed with
  it through the agent lane, without a CAPTCHA.
- **Innovation:** Agent ID as the missing "who is the end user" layer for web bot
  authentication, with accountability that survives key rotation.

## Owner permissions

`AgentKeyRegistry` has no owner or admin. Nobody can mint, pause, freeze, upgrade, change
fees or withdraw funds; it holds no funds and has no payable function. Each address can
only register and revoke its own keys. Details: `docs/SECURITY.md`.

## Safety rules

- No QR-code or pairing-code login on any website, and no stored wallet sessions.
- The skill never bypasses confirmation: the tool only prints a call for the wallet to
  preview, and the user confirms each transaction.
- No asset transfers, scheduled collection or token approvals. Registration moves no funds.
- Contracts are open-source with permissions documented (there are none).
- No "Binance" or "BNB" in the project, token or domain name. There is no token.
- No collection of seed phrases, private keys, API secrets or pairing codes. The signing
  key is generated locally and never leaves the user's machine.
- No promised returns; the product involves no trading.
- Not a name-to-wallet lookup tool: sites receive only a per-site pseudonym, and the
  product never resolves or displays an agent's name.
