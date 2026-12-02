import { describe, expect, it } from "vitest";
import { base64UrlDecode, encodeKeyLabel, type KeyChecker } from "agent-id-lane-core";
import { verifierFromJWK } from "web-bot-auth/crypto";
import { handle, type Env } from "../src/index.js";

const env: Env = { GATEWAY_SUFFIX: "agents.example.com", REGISTRY_ADDRESS: "0x1111111111111111111111111111111111111111" };
const OWNER = "0x00000000000000000000000000000000000000aa" as const;
const key = crypto.getRandomValues(new Uint8Array(32));
const base = `https://${encodeKeyLabel(key)}.agents.example.com`;
const PATH = "/.well-known/http-message-signatures-directory";
const valid: KeyChecker = async () => ({ valid: true, owner: OWNER, expiresAt: Math.floor(Date.now() / 1000) + 3600 });

describe("directory gateway", () => {
  it("serves a JWKS for a registered key", async () => {
    const res = await handle(new Request(base + PATH), env, valid);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/http-message-signatures-directory+json");
    expect(res.headers.get("cache-control")).toBe("public, max-age=60");
    const { keys } = (await res.json()) as { keys: Array<JsonWebKey & { kid: string }> };
    expect(keys).toHaveLength(1);
    expect(base64UrlDecode(keys[0]!.x!)).toEqual(key);
    expect("d" in keys[0]!).toBe(false);
    const { kty, crv, x } = keys[0]!;
    expect(keys[0]!.kid).toBe((await verifierFromJWK({ kty, crv, x })).keyid);
  });

  it("returns 404 for unregistered keys, other paths and foreign hosts", async () => {
    const invalid: KeyChecker = async () => ({ valid: false, owner: OWNER, expiresAt: 0 });
    expect((await handle(new Request(base + PATH), env, invalid)).status).toBe(404);
    expect((await handle(new Request(base + "/"), env, valid)).status).toBe(404);
    expect((await handle(new Request("https://agents.example.com" + PATH), env, valid)).status).toBe(404);
    expect((await handle(new Request("https://nope.agents.example.com" + PATH), env, valid)).status).toBe(404);
  });

  it("does not cache past the key's expiry", async () => {
    const soon: KeyChecker = async () => ({ valid: true, owner: OWNER, expiresAt: Math.floor(Date.now() / 1000) + 10 });
    const res = await handle(new Request(base + PATH), env, soon);
    expect(Number(res.headers.get("cache-control")!.split("=")[1])).toBeLessThanOrEqual(10);
  });

  it("returns 503 without caching when the registry is unreachable", async () => {
    const down: KeyChecker = async () => {
      throw new Error("rpc");
    };
    const res = await handle(new Request(base + PATH), env, down);
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects other methods", async () => {
    expect((await handle(new Request(base + PATH, { method: "POST" }), env, valid)).status).toBe(405);
  });
});
