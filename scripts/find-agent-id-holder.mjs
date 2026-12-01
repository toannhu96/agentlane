#!/usr/bin/env node
// Prints one address that currently holds an Agent ID, found from recent token transfers.
// Read-only. Used by the mainnet end-to-end test to simulate calls from a real holder.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(fileURLToPath(new URL("../packages/core/package.json", import.meta.url)));
const { createPublicClient, fallback, http, parseAbiItem } = require("viem");
const { bsc } = require("viem/chains");

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";
const urls = (process.env.RPC_URLS || "https://bsc-rpc.publicnode.com,https://bsc-dataseed.bnbchain.org").split(",");
const client = createPublicClient({ chain: bsc, transport: fallback(urls.map((u) => http(u.trim(), { retryCount: 4, retryDelay: 500 }))) });
const transfer = parseAbiItem("event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)");
const balanceOf = parseAbiItem("function balanceOf(address) view returns (uint256)");

const head = await client.getBlockNumber();
for (let to = head; to > head - 200_000n; to -= 2_000n) {
  const logs = await client.getLogs({ address: AGENT_ID, event: transfer, fromBlock: to - 1_999n, toBlock: to });
  for (const log of logs.reverse()) {
    const holder = log.args.to;
    if (holder && (await client.readContract({ address: AGENT_ID, abi: [balanceOf], functionName: "balanceOf", args: [holder] })) > 0n) {
      console.log(holder);
      process.exit(0);
    }
  }
}
console.error("No recent Agent ID holder found");
process.exit(1);
