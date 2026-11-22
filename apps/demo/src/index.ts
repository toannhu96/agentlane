import { cachedKeyChecker, createKeyChecker, type KeyChecker } from "@agentlane/core";
import { verifyAgentRequest, type NonceStore } from "@agentlane/verifier";
import { renderPage } from "./page.js";

interface KVNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

export interface Env {
  GATEWAY_SUFFIX: string;
  REGISTRY_ADDRESS: `0x${string}`;
  RPC_URLS?: string;
  /** How long registry answers are cached, in seconds. Default 60. */
  KEY_CACHE_SECONDS?: string;
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  SITE_SECRET: string;
  NONCES: KVNamespace;
}

export interface Deps {
  checkKey: KeyChecker;
  nonceStore: NonceStore;
  verifyTurnstile: (token: string, remoteIp: string | null) => Promise<boolean>;
}

/**
 * KV-backed nonce store. KV is not atomic, so two copies of one request arriving within
 * the same instant at different locations could both pass. Use a Durable Object where
 * a duplicate would cause real harm (payments, one-time actions).
 */
export class KvNonceStore implements NonceStore {
  constructor(private readonly kv: KVNamespace) {}

  async putIfAbsent(nonce: string, ttlSeconds: number): Promise<boolean> {
    const key = `nonce:${nonce}`;
    if ((await this.kv.get(key)) !== null) return false;
    await this.kv.put(key, "1", { expirationTtl: Math.max(60, ttlSeconds) });
    return true;
  }
}

export async function siteverify(secret: string, token: string, remoteIp: string | null): Promise<boolean> {
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set("remoteip", remoteIp);
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  if (!res.ok) return false;
  return ((await res.json()) as { success?: boolean }).success === true;
}

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...SECURITY_HEADERS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function handle(request: Request, env: Env, deps: Deps): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/" && request.method === "GET") {
    return new Response(renderPage({ siteKey: env.TURNSTILE_SITE_KEY, registry: env.REGISTRY_ADDRESS }), {
      headers: {
        ...SECURITY_HEADERS,
        "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy":
          "default-src 'none'; script-src 'unsafe-inline' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'",
      },
    });
  }

  if (url.pathname === "/api/submit") {
    if (request.method !== "POST") return json(405, { error: "Use POST" });

    // Lane 1: a request signed by a key an Agent ID holder registered on-chain.
    const agent = await verifyAgentRequest(request.clone(), {
      gatewaySuffix: env.GATEWAY_SUFFIX,
      siteSecret: env.SITE_SECRET,
      checkKey: deps.checkKey,
      nonceStore: deps.nonceStore,
    });
    if (agent.ok) return json(200, { ok: true, lane: "agent", agentRef: agent.agentRef.slice(0, 16) });

    // A signed request that fails is refused outright rather than downgraded.
    if (agent.reason !== "unsigned") {
      const status = agent.reason === "registry-unavailable" ? 503 : 401;
      return json(status, { ok: false, error: `Agent signature rejected: ${agent.reason}` });
    }

    // Lane 2: everyone else proves themselves with Turnstile.
    const form = await request.formData().catch(() => null);
    const token = form?.get("cf-turnstile-response");
    if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
      return json(403, { ok: false, error: "Complete the Turnstile check, or sign the request with a registered Agent ID key." });
    }
    const passed = await deps.verifyTurnstile(token, request.headers.get("cf-connecting-ip"));
    return passed ? json(200, { ok: true, lane: "human" }) : json(403, { ok: false, error: "Turnstile check failed" });
  }

  return json(404, { error: "Not found" });
}

function cacheSeconds(value: string | undefined, fallback: number): number {
  const seconds = Number(value);
  return value !== undefined && Number.isFinite(seconds) && seconds >= 0 ? seconds : fallback;
}

let checker: KeyChecker | undefined;

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    checker ??= cachedKeyChecker(
      createKeyChecker({ registry: env.REGISTRY_ADDRESS, rpcUrls: env.RPC_URLS?.split(",").map((u) => u.trim()) }),
      cacheSeconds(env.KEY_CACHE_SECONDS, 60),
    );
    return handle(request, env, {
      checkKey: checker,
      nonceStore: new KvNonceStore(env.NONCES),
      verifyTurnstile: (token, ip) => siteverify(env.TURNSTILE_SECRET_KEY, token, ip),
    });
  },
};
