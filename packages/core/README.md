# agent-id-lane-core

Shared building blocks for [AgentLane](https://github.com/toannhu96/agentlane): Ed25519 key
encoding for Web Bot Auth key directories, and a read-only client for the `AgentKeyRegistry`
contract on BNB Smart Chain.

Most sites want [`agent-id-lane-verifier`](https://www.npmjs.com/package/agent-id-lane-verifier)
instead, which re-exports what is needed from here.

```ts
import { cachedKeyChecker, createKeyChecker } from "agent-id-lane-core";

const checkKey = cachedKeyChecker(createKeyChecker({ registry: "0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156" }));
const status = await checkKey("0x<32-byte Ed25519 public key in hex>");
// { valid: boolean, owner: "0x…", expiresAt: <unix seconds> }
```

MIT licensed.
