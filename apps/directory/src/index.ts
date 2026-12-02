import {
  bytesToHex,
  cachedKeyChecker,
  createKeyChecker,
  pubKeyFromHost,
  publicJwk,
  type KeyChecker,
} from "agent-id-lane-core";
import { HTTP_MESSAGE_SIGNATURES_DIRECTORY, jwkToKeyID } from "web-bot-auth";

export interface Env {
  GATEWAY_SUFFIX: string;
  REGISTRY_ADDRESS: `0x${string}`;
  RPC_URLS?: string;
  /** How long registry answers are cached, in seconds. Default 30. */
  KEY_CACHE_SECONDS?: string;
}

const DIRECTORY_TYPE = "application/http-message-signatures-directory+json";
const BASE_HEADERS = { "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": "*" };

function text(status: number, body: string, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { ...BASE_HEADERS, "Content-Type": "text/plain; charset=utf-8", ...headers } });
}

/**
 * Serves a Web Bot Auth key directory for `<base32 key>.<GATEWAY_SUFFIX>`.
 * The key is taken from the hostname; the chain decides whether it is published.
 */
export async function handle(request: Request, env: Env, checkKey: KeyChecker): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return text(405, "Method not allowed", { Allow: "GET, HEAD" });
  }
  const url = new URL(request.url);
  const pubKey = pubKeyFromHost(url.hostname, env.GATEWAY_SUFFIX);
  if (!pubKey || url.pathname !== HTTP_MESSAGE_SIGNATURES_DIRECTORY) return text(404, "Not found");

  let status;
  try {
    status = await checkKey(bytesToHex(pubKey));
  } catch {
    return text(503, "Registry unavailable", { "Cache-Control": "no-store", "Retry-After": "5" });
  }
  if (!status.valid) return text(404, "Key not registered, expired or revoked", { "Cache-Control": "max-age=30" });

  const jwk = publicJwk(pubKey);
  const kid = await jwkToKeyID(jwk, (data) => crypto.subtle.digest("SHA-256", data), (bytes) =>
    btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
  );
  const maxAge = Math.max(0, Math.min(60, status.expiresAt - Math.floor(Date.now() / 1000)));
  const body = JSON.stringify({ keys: [{ ...jwk, kid, use: "sig", exp: status.expiresAt }] });
  return new Response(request.method === "HEAD" ? null : body, {
    headers: { ...BASE_HEADERS, "Content-Type": DIRECTORY_TYPE, "Cache-Control": `public, max-age=${maxAge}` },
  });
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
      cacheSeconds(env.KEY_CACHE_SECONDS, 30),
    );
    return handle(request, env, checker);
  },
};
