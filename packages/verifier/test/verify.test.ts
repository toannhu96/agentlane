import { describe, expect, it } from "vitest";
import { generateNonce, sign } from "web-bot-auth";
import { signerFromJWK } from "web-bot-auth/crypto";
import { base64UrlDecode, bytesToHex, signatureAgentUrl, type KeyChecker } from "agent-id-lane-core";
import { MemoryNonceStore, verifyAgentRequest, type VerifyAgentOptions } from "../src/index.js";

const SUFFIX = "agents.example.com";
const OWNER = "0x00000000000000000000000000000000000000aa" as const;

async function newKey() {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  delete jwk.alg; // WebCrypto emits "Ed25519"; the library expects "EdDSA" or nothing
  return { jwk, pubKey: base64UrlDecode(jwk.x!) };
}

async function signedRequest(
  key: Awaited<ReturnType<typeof newKey>>,
  opts: { url?: string; agent?: string; legacy?: boolean; created?: Date; lifetimeMs?: number; nonce?: string | null } = {},
) {
  const url = opts.url ?? "https://shop.example/submit";
  const agentUrl = opts.agent ?? signatureAgentUrl(key.pubKey, SUFFIX);
  const signatureAgent = opts.legacy ? `"${agentUrl}"` : `sig1="${agentUrl}"`;
  const created = opts.created ?? new Date();
  const fields = await sign(new Request(url, { headers: { "Signature-Agent": signatureAgent } }), {
    signer: await signerFromJWK(key.jwk),
    created,
    expires: new Date(created.getTime() + (opts.lifetimeMs ?? 60_000)),
    ...(opts.nonce === null ? {} : { nonce: opts.nonce ?? generateNonce() }),
  });
  return new Request(url, {
    method: "POST",
    headers: {
      Signature: fields.signature,
      "Signature-Input": fields.signatureInput,
      "Signature-Agent": signatureAgent,
    },
  });
}

function options(checkKey?: KeyChecker): VerifyAgentOptions {
  return {
    gatewaySuffix: SUFFIX,
    siteSecret: "site-secret",
    nonceStore: new MemoryNonceStore(),
    checkKey:
      checkKey ?? (async () => ({ valid: true, owner: OWNER, expiresAt: Math.floor(Date.now() / 1000) + 3600 })),
  };
}

describe("verifyAgentRequest", () => {
  it("accepts a correctly signed request from a registered key", async () => {
    const key = await newKey();
    let asked = "";
    const opts = options(async (hex) => {
      asked = hex;
      return { valid: true, owner: OWNER, expiresAt: Math.floor(Date.now() / 1000) + 3600 };
    });
    const result = await verifyAgentRequest(await signedRequest(key), opts);
    expect(result.ok).toBe(true);
    expect(asked).toBe(bytesToHex(key.pubKey));
    if (result.ok) expect(result.agentRef).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepts the legacy string form of Signature-Agent", async () => {
    const key = await newKey();
    const result = await verifyAgentRequest(await signedRequest(key, { legacy: true }), options());
    expect(result).toMatchObject({ ok: true });
  });

  it("gives the same owner the same pseudonym per site, and a different one across sites", async () => {
    const a = await verifyAgentRequest(await signedRequest(await newKey()), options());
    const b = await verifyAgentRequest(await signedRequest(await newKey()), options());
    const other = await verifyAgentRequest(await signedRequest(await newKey()), { ...options(), siteSecret: "other" });
    expect(a.ok && b.ok && other.ok).toBe(true);
    if (a.ok && b.ok && other.ok) {
      expect(a.agentRef).toBe(b.agentRef);
      expect(a.agentRef).not.toBe(other.agentRef);
    }
  });

  it("reports unsigned requests", async () => {
    const result = await verifyAgentRequest(new Request("https://shop.example/submit"), options());
    expect(result).toEqual({ ok: false, reason: "unsigned" });
  });

  it("rejects a replayed request", async () => {
    const key = await newKey();
    const opts = options();
    const request = await signedRequest(key);
    expect((await verifyAgentRequest(request.clone(), opts)).ok).toBe(true);
    expect(await verifyAgentRequest(request.clone(), opts)).toEqual({ ok: false, reason: "replayed" });
  });

  it("rejects a signature replayed against a different host", async () => {
    const key = await newKey();
    const original = await signedRequest(key);
    const moved = new Request("https://other.example/submit", { method: "POST", headers: original.headers });
    expect(await verifyAgentRequest(moved, options())).toEqual({ ok: false, reason: "bad-signature" });
  });

  it("rejects expired and over-long signatures", async () => {
    const key = await newKey();
    const old = await signedRequest(key, { created: new Date(Date.now() - 10 * 60_000) });
    expect(await verifyAgentRequest(old, options())).toEqual({ ok: false, reason: "bad-signature" });
    const long = await signedRequest(key, { lifetimeMs: 60 * 60_000 });
    expect(await verifyAgentRequest(long, options())).toEqual({ ok: false, reason: "bad-signature" });
  });

  it("rejects a Signature-Agent outside the gateway suffix", async () => {
    const key = await newKey();
    const request = await signedRequest(key, { agent: signatureAgentUrl(key.pubKey, "evil.example") });
    expect(await verifyAgentRequest(request, options())).toEqual({ ok: false, reason: "bad-signature-agent" });
  });

  it("rejects a Signature-Agent that names someone else's key", async () => {
    const key = await newKey();
    const victim = await newKey();
    const request = await signedRequest(key, { agent: signatureAgentUrl(victim.pubKey, SUFFIX) });
    expect(await verifyAgentRequest(request, options())).toEqual({ ok: false, reason: "bad-signature-agent" });
  });

  it("rejects a tampered signature", async () => {
    const key = await newKey();
    const request = await signedRequest(key);
    const headers = new Headers(request.headers);
    const sig = headers.get("signature")!;
    const i = sig.indexOf(":") + 5;
    headers.set("signature", sig.slice(0, i) + (sig[i] === "A" ? "B" : "A") + sig.slice(i + 1));
    const tampered = new Request(request.url, { method: "POST", headers });
    expect(await verifyAgentRequest(tampered, options())).toEqual({ ok: false, reason: "bad-signature" });
  });

  it("rejects keys the registry does not consider valid", async () => {
    const key = await newKey();
    const zero = "0x0000000000000000000000000000000000000000" as const;
    const unknown = options(async () => ({ valid: false, owner: zero, expiresAt: 0 }));
    expect(await verifyAgentRequest(await signedRequest(key), unknown)).toEqual({ ok: false, reason: "key-not-valid" });
    const stale = options(async () => ({ valid: true, owner: OWNER, expiresAt: Math.floor(Date.now() / 1000) - 5 }));
    expect(await verifyAgentRequest(await signedRequest(key), stale)).toEqual({ ok: false, reason: "key-not-valid" });
  });

  it("fails closed when the registry cannot be reached", async () => {
    const key = await newKey();
    const down = options(async () => {
      throw new Error("rpc down");
    });
    expect(await verifyAgentRequest(await signedRequest(key), down)).toEqual({
      ok: false,
      reason: "registry-unavailable",
    });
  });

  it("requires a nonce", async () => {
    const key = await newKey();
    const result = await verifyAgentRequest(await signedRequest(key, { nonce: null }), options());
    expect(result.ok).toBe(false);
  });
});
