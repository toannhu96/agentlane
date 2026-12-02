// Opt-in end-to-end test against a local chain. See README "Local end-to-end test".
// Run with: E2E_RPC=http://127.0.0.1:8545 E2E_REGISTRY=0x... E2E_HOLDER=0x... pnpm vitest run test/e2e.local.test.ts
import { describe, expect, it } from "vitest";
import { createTestClient, http, publicActions, walletActions } from "viem";
import { hardhat } from "viem/chains";
import { bytesToHex, createKeyChecker } from "agent-id-lane-core";
import { MemoryNonceStore, verifyAgentRequest } from "agent-id-lane-verifier";
import { buildRegisterCall, buildRevokeCall, signRequest } from "../src/actions.js";
import { generateKey } from "../src/keystore.js";

const { E2E_RPC, E2E_REGISTRY, E2E_HOLDER } = process.env;

describe.skipIf(!E2E_RPC)("local chain end to end", () => {
  it("registers, verifies, revokes and then rejects", async () => {
    const registry = E2E_REGISTRY as `0x${string}`;
    const holder = E2E_HOLDER as `0x${string}`;
    const chain = createTestClient({ chain: hardhat, mode: "hardhat", transport: http(E2E_RPC) })
      .extend(publicActions)
      .extend(walletActions);
    const checkKey = createKeyChecker({ registry, rpcUrls: [E2E_RPC!] });
    const key = await generateKey();
    const options = () => ({ gatewaySuffix: "agents.example.com", siteSecret: "s", nonceStore: new MemoryNonceStore(), checkKey });
    const signed = () => signRequest(new Request("https://shop.example/x", { method: "POST" }), key, { gatewaySuffix: "agents.example.com" });
    const send = async (call: { to: `0x${string}`; data: `0x${string}` }) =>
      chain.waitForTransactionReceipt({ hash: await chain.sendTransaction({ account: holder, to: call.to, data: call.data }) });

    expect(await verifyAgentRequest(await signed(), options())).toEqual({ ok: false, reason: "key-not-valid" });

    const block = await chain.getBlock();
    const register = buildRegisterCall({ registry, pubKey: key.pubKey, ttlSeconds: 86400, now: new Date(Number(block.timestamp) * 1000) });
    expect((await send(register)).status).toBe("success");
    expect((await checkKey(bytesToHex(key.pubKey))).owner.toLowerCase()).toBe(holder.toLowerCase());
    expect(await verifyAgentRequest(await signed(), options())).toMatchObject({ ok: true });

    expect((await send(buildRevokeCall({ registry, pubKey: key.pubKey }))).status).toBe("success");
    expect(await verifyAgentRequest(await signed(), options())).toEqual({ ok: false, reason: "key-not-valid" });
  });
});
