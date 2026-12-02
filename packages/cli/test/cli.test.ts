import { mkdtemp, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { decodeFunctionData } from "viem";
import { AGENT_ID_ABI, AGENT_ID_ADDRESS, REGISTRY_ABI, bytesToHex } from "agent-id-lane-core";
import { MemoryNonceStore, verifyAgentRequest } from "agent-id-lane-verifier";
import { buildRegisterCall, buildRevokeCall, buildWalletCheckCall, parseTtl, signRequest } from "../src/actions.js";
import { generateKey, loadKey, saveKey } from "../src/keystore.js";

const REGISTRY = "0x1111111111111111111111111111111111111111" as const;
const OWNER = "0x00000000000000000000000000000000000000aa" as const;

describe("keystore", () => {
  it("writes a private key readable only by the user and reloads it", async () => {
    const home = join(await mkdtemp(join(tmpdir(), "agentlane-")), "home");
    const key = await generateKey();
    const path = await saveKey(home, key);
    expect((await stat(path)).mode & 0o777).toBe(0o600);
    expect((await stat(home)).mode & 0o777).toBe(0o700);
    expect((await loadKey(home))!.pubKey).toEqual(key.pubKey);
  });

  it("refuses to overwrite unless asked, and keeps the previous key", async () => {
    const home = await mkdtemp(join(tmpdir(), "agentlane-"));
    const first = await generateKey();
    await saveKey(home, first);
    await expect(saveKey(home, await generateKey())).rejects.toThrow();
    const second = await generateKey();
    await saveKey(home, second, { overwrite: true });
    expect((await loadKey(home))!.pubKey).toEqual(second.pubKey);
    expect(JSON.parse(await readFile(join(home, "key.json.previous"), "utf8")).jwk.x).toBe(first.jwk.x);
  });

  it("returns null when there is no key", async () => {
    expect(await loadKey(await mkdtemp(join(tmpdir(), "agentlane-")))).toBeNull();
  });
});

describe("contract calls", () => {
  it("parses durations", () => {
    expect(parseTtl("12h")).toBe(43200);
    expect(parseTtl("7d")).toBe(604800);
    for (const bad of ["0d", "31d", "7", "abc", "-1d"]) expect(() => parseTtl(bad)).toThrow();
  });

  it("encodes registerKey with an expiry inside the on-chain limit", async () => {
    const key = await generateKey();
    const now = new Date("2026-12-01T00:00:00Z");
    const call = buildRegisterCall({ registry: REGISTRY, pubKey: key.pubKey, ttlSeconds: parseTtl("30d"), now, from: OWNER });
    const decoded = decodeFunctionData({ abi: REGISTRY_ABI, data: call.data });
    expect(decoded.functionName).toBe("registerKey");
    expect(decoded.args![0]).toBe(bytesToHex(key.pubKey));
    expect(Number(decoded.args![1])).toBe(call.expiresAt);
    expect(call.expiresAt - now.getTime() / 1000).toBeLessThan(30 * 86400);
    expect(call.previewCommand).toContain(`--to ${REGISTRY}`);
    expect(call.previewCommand).toContain(`--from ${OWNER}`);
    expect(call.previewCommand).toContain("--binanceChainId 56");
    expect(call.previewCommand).not.toContain("execute");
  });

  it("encodes revokeKey and rejects a malformed sender", async () => {
    const key = await generateKey();
    const call = buildRevokeCall({ registry: REGISTRY, pubKey: key.pubKey });
    expect(decodeFunctionData({ abi: REGISTRY_ABI, data: call.data }).functionName).toBe("revokeKey");
    expect(() => buildRevokeCall({ registry: REGISTRY, pubKey: key.pubKey, from: "0x12; rm -rf /" })).toThrow();
  });
});

describe("wallet check", () => {
  it("builds a zero-value balanceOf call on the Agent ID token", () => {
    const call = buildWalletCheckCall(OWNER);
    const decoded = decodeFunctionData({ abi: AGENT_ID_ABI, data: call.data });
    expect(decoded.functionName).toBe("balanceOf");
    expect(decoded.args![0].toLowerCase()).toBe(OWNER);
    expect(call.to).toBe(AGENT_ID_ADDRESS);
    expect(call.previewCommand).toContain(`--to ${AGENT_ID_ADDRESS}`);
    expect(call.previewCommand).toContain("--value 0");
    expect(call.previewCommand).not.toContain("execute");
  });

  it("rejects a malformed address", () => {
    expect(() => buildWalletCheckCall("0x123")).toThrow();
    expect(() => buildWalletCheckCall("0x12; rm -rf /")).toThrow();
  });
});

describe("signRequest", () => {
  const verifierOptions = () => ({
    gatewaySuffix: "agents.example.com",
    siteSecret: "s",
    nonceStore: new MemoryNonceStore(),
    checkKey: async () => ({ valid: true, owner: OWNER, expiresAt: Math.floor(Date.now() / 1000) + 3600 }),
  });

  it("produces requests the verifier accepts, in both header forms", async () => {
    const key = await generateKey();
    for (const legacyAgentHeader of [false, true]) {
      const request = new Request("https://shop.example/form", { method: "POST", body: "a=1", headers: { "x-a": "b" } });
      const signed = await signRequest(request, key, { gatewaySuffix: "agents.example.com", legacyAgentHeader });
      expect(signed.headers.get("x-a")).toBe("b");
      expect(await signed.clone().text()).toBe("a=1");
      expect(await verifyAgentRequest(signed, verifierOptions())).toMatchObject({ ok: true });
    }
  });
});
