import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { generateNonce, sign } from "web-bot-auth";
import { signerFromJWK } from "web-bot-auth/crypto";
import { base64UrlDecode, signatureAgentUrl } from "agent-id-lane-core";
import { MemoryNonceStore } from "agent-id-lane-verifier";
import { KvNonceStore, KvRateLimiter, handle, type Deps, type Env } from "../src/index.js";

const OWNER = "0x00000000000000000000000000000000000000aa" as const;
const env = {
  GATEWAY_SUFFIX: "agents.example.com",
  REGISTRY_ADDRESS: "0x1111111111111111111111111111111111111111",
  TURNSTILE_SITE_KEY: 'k"><script>',
  TURNSTILE_SECRET_KEY: "x",
  SITE_SECRET: "s",
  NONCES: { get: async () => null, put: async () => {} },
} satisfies Env;

function deps(over: Partial<Deps> = {}): Deps {
  return {
    checkKey: async () => ({ valid: true, owner: OWNER, expiresAt: Math.floor(Date.now() / 1000) + 3600 }),
    nonceStore: new MemoryNonceStore(),
    rateLimiter: { allow: async () => true },
    verifyTurnstile: async (token) => token === "good",
    ...over,
  };
}

async function signedPost() {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  delete jwk.alg;
  const agent = `sig1="${signatureAgentUrl(base64UrlDecode(jwk.x!), env.GATEWAY_SUFFIX)}"`;
  const url = "https://demo.example/api/submit";
  const fields = await sign(new Request(url, { headers: { "Signature-Agent": agent } }), {
    signer: await signerFromJWK(jwk),
    created: new Date(),
    expires: new Date(Date.now() + 60_000),
    nonce: generateNonce(),
  });
  return new Request(url, {
    method: "POST",
    body: new URLSearchParams({ message: "hi" }),
    headers: { Signature: fields.signature, "Signature-Input": fields.signatureInput, "Signature-Agent": agent },
  });
}

const humanPost = (token?: string) =>
  new Request("https://demo.example/api/submit", {
    method: "POST",
    body: new URLSearchParams(token === undefined ? { message: "hi" } : { message: "hi", "cf-turnstile-response": token }),
  });

describe("demo site", () => {
  it("lets a registered agent through without Turnstile", async () => {
    const res = await handle(await signedPost(), env, deps({ verifyTurnstile: async () => { throw new Error("not called"); } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, lane: "agent" });
  });

  it("refuses a signed request with an unregistered key instead of downgrading it", async () => {
    const zero = "0x0000000000000000000000000000000000000000" as const;
    const res = await handle(await signedPost(), env, deps({ checkKey: async () => ({ valid: false, owner: zero, expiresAt: 0 }) }));
    expect(res.status).toBe(401);
  });

  it("returns 503 for signed requests while the registry is unreachable", async () => {
    const res = await handle(await signedPost(), env, deps({ checkKey: async () => { throw new Error("rpc"); } }));
    expect(res.status).toBe(503);
  });

  it("accepts humans with a valid Turnstile token and rejects the rest", async () => {
    expect((await handle(humanPost("good"), env, deps())).status).toBe(200);
    expect((await handle(humanPost("bad"), env, deps())).status).toBe(403);
    expect((await handle(humanPost(), env, deps())).status).toBe(403);
  });

  it("serves the page with escaped config and a content security policy", async () => {
    const res = await handle(new Request("https://demo.example/"), env, deps());
    const html = await res.text();
    expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(html).not.toContain('k"><script>');
    expect(html).toContain("k&quot;&gt;&lt;script&gt;");
  });

  it("embeds the demo video from the no-cookie YouTube domain and allows it in the CSP", async () => {
    const res = await handle(new Request("https://demo.example/"), env, deps());
    const html = await res.text();
    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/cefuNPnd-Ew"');
    expect(res.headers.get("content-security-policy")).toMatch(/frame-src [^;]*https:\/\/www\.youtube-nocookie\.com/);
  });

  it("serves the agent skill as markdown, identical to skill/SKILL.md", async () => {
    const res = await handle(new Request("https://demo.example/skill.md"), env, deps());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    const source = readFileSync(fileURLToPath(new URL("../../../skill/SKILL.md", import.meta.url)), "utf8");
    expect(await res.text()).toBe(source);
  });

  it("tells agents how to register with the published CLI and their Agentic Wallet", async () => {
    const html = await (await handle(new Request("https://demo.example/"), env, deps())).text();
    expect(html).toContain('href="/skill.md"');
    expect(html).toContain("npx agent-id-lane init");
    expect(html).toContain("npx agent-id-lane register --ttl 7d --from");
    expect(html).toContain("baw contract-call execute");
    expect(html).not.toMatch(/^agentlane /m);
  });

  it("handles unknown routes and methods", async () => {
    expect((await handle(new Request("https://demo.example/skill.md", { method: "POST" }), env, deps())).status).toBe(404);
    expect((await handle(new Request("https://demo.example/nope"), env, deps())).status).toBe(404);
    expect((await handle(new Request("https://demo.example/api/submit"), env, deps())).status).toBe(405);
  });
});

describe("rate limiting", () => {
  const memoryKv = () => {
    const data = new Map<string, string>();
    return { get: async (k: string) => data.get(k) ?? null, put: async (k: string, v: string) => void data.set(k, v) };
  };

  it("returns 429 with Retry-After once an agent is over its limit", async () => {
    const d = deps({ rateLimiter: new KvRateLimiter(memoryKv(), 2) });
    expect((await handle(await signedPost(), env, d)).status).toBe(200);
    expect((await handle(await signedPost(), env, d)).status).toBe(200);
    const res = await handle(await signedPost(), env, d);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
  });

  it("counts per agent and resets in the next minute", async () => {
    let now = 0;
    const limiter = new KvRateLimiter(memoryKv(), 1, () => now);
    expect(await limiter.allow("a")).toBe(true);
    expect(await limiter.allow("a")).toBe(false);
    expect(await limiter.allow("b")).toBe(true);
    now = 60_000;
    expect(await limiter.allow("a")).toBe(true);
  });
});

describe("KvNonceStore", () => {
  it("accepts a nonce once", async () => {
    const data = new Map<string, string>();
    const ttl: number[] = [];
    const store = new KvNonceStore({
      get: async (k) => data.get(k) ?? null,
      put: async (k, v, o) => { data.set(k, v); ttl.push(o?.expirationTtl ?? 0); },
    });
    expect(await store.putIfAbsent("n", 10)).toBe(true);
    expect(await store.putIfAbsent("n", 10)).toBe(false);
    expect(ttl[0]).toBe(60); // KV's minimum expiry
  });
});
