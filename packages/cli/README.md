# agent-id-lane

Command line tool for [AgentLane](https://github.com/toannhu96/agentlane): register a Web Bot
Auth signing key against your Agent ID on BNB Chain, and send signed web requests that
participating sites accept without a CAPTCHA.

```bash
npx agent-id-lane init
npx agent-id-lane register --ttl 7d --from <your Agentic Wallet address>
npx agent-id-lane fetch https://site.example/api/form -d "message=hello"
```

`register` and `revoke` never send a transaction. They print a `baw contract-call preview`
command for your Binance Agentic Wallet; you review the preview and confirm it yourself.
The signing key is created locally in `~/.agentlane/key.json` and never leaves your machine.

Run `npx agent-id-lane help` for all commands. Installed globally, the command is `agentlane`.

This package is not related to the `agentlane` package on npm. MIT licensed.
