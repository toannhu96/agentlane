import {
  bytesToHex,
  pubKeyFromSignatureAgent,
  publicJwk,
  type KeyChecker,
} from "agent-id-lane-core";
import { verify } from "web-bot-auth";
import { verifierFromJWK } from "web-bot-auth/crypto";

// Re-exported so a site needs only this one package.
export {
  AGENT_ID_ADDRESS,
  DEFAULT_BSC_RPC_URLS,
  cachedKeyChecker,
  createKeyChecker,
  type KeyChecker,
  type KeyStatus,
} from "agent-id-lane-core";

/** The live AgentKeyRegistry on BNB Smart Chain. */
export const AGENTLANE_REGISTRY = "0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156" as const;

/** Domain of the live AgentLane key directory, used as `gatewaySuffix`. */
export const AGENTLANE_GATEWAY = "agents.mermail.app";

/** Stores nonces so a signed request cannot be replayed. */
export interface NonceStore {
  /** Record the nonce. Resolve false if it was already present. */
  putIfAbsent(nonce: string, ttlSeconds: number): Promise<boolean>;
}

export interface VerifyAgentOptions {
  /** Hostname suffix of the key directory gateway, e.g. `agents.example.com`. */
  gatewaySuffix: string;
  /** Looks a key up in the on-chain registry. Wrap it in `cachedKeyChecker`. */
  checkKey: KeyChecker;
  nonceStore: NonceStore;
  /** Secret used to derive per-site agent pseudonyms. Keep it private and stable. */
  siteSecret: string;
  /** Longest accepted signature lifetime in seconds. Default 300. */
  maxAgeSeconds?: number;
  /** Tolerated clock difference in seconds. Default 30. */
  clockSkewSeconds?: number;
  now?: Date;
}

export type FailureReason =
  | "unsigned"
  | "bad-signature-agent"
  | "bad-signature"
  | "missing-nonce"
  | "replayed"
  | "key-not-valid"
  | "registry-unavailable";

export type VerifyAgentResult =
  | {
      ok: true;
      /** Stable per-site pseudonym for the Agent ID holder. Use it for rate limits and bans. */
      agentRef: string;
      keyid: string;
      /** When the on-chain key registration expires (Unix seconds). */
      keyExpiresAt: number;
    }
  | { ok: false; reason: FailureReason };

const fail = (reason: FailureReason): VerifyAgentResult => ({ ok: false, reason });

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  return bytesToHex(mac).slice(2);
}

/**
 * Verify that a request was signed (Web Bot Auth) by a key that an Agent ID holder
 * currently has registered on-chain. Never throws: any failure returns `ok: false`
 * so the caller can fall back to its normal challenge.
 */
export async function verifyAgentRequest(request: Request, options: VerifyAgentOptions): Promise<VerifyAgentResult> {
  const headers = request.headers;
  if (!headers.has("signature") || !headers.has("signature-input") || !headers.has("signature-agent")) {
    return fail("unsigned");
  }
  if (!options.siteSecret) throw new Error("siteSecret is required");

  const maxAge = options.maxAgeSeconds ?? 300;
  const clockSkew = options.clockSkewSeconds ?? 30;
  let pubKey: Uint8Array | null = null;
  let agentRejected = false;
  let verified;
  try {
    verified = await verify(request, {
      algorithms: ["ed25519"],
      maxAge,
      clockSkew,
      now: options.now,
      // The candidate is untrusted. The key comes only from the hostname label, and must
      // hash to the keyid the request claims; the signature check then proves possession.
      resolver: async (candidate) => {
        const uri = candidate.signatureAgent?.uri;
        pubKey = uri ? pubKeyFromSignatureAgent(uri, options.gatewaySuffix) : null;
        const verifier = pubKey ? await verifierFromJWK(publicJwk(pubKey)) : null;
        if (!verifier || verifier.keyid !== candidate.keyid) {
          agentRejected = true;
          throw new Error("Signature-Agent does not identify the signing key");
        }
        return verifier;
      },
    });
  } catch {
    return fail(agentRejected ? "bad-signature-agent" : "bad-signature");
  }
  if (!pubKey || !verified.signatureAgent) return fail("bad-signature-agent");
  // The library bounds a signature's age; also bound the lifetime it claims for itself.
  if (verified.expires.getTime() - verified.created.getTime() > maxAge * 1000) return fail("bad-signature");
  if (!verified.nonce) return fail("missing-nonce");

  let status;
  try {
    status = await options.checkKey(bytesToHex(pubKey));
  } catch {
    return fail("registry-unavailable");
  }
  const nowSeconds = (options.now ?? new Date()).getTime() / 1000;
  if (!status.valid || status.expiresAt <= nowSeconds) return fail("key-not-valid");

  // Last, so that only genuine requests consume nonce storage.
  const fresh = await options.nonceStore.putIfAbsent(`${verified.keyid}:${verified.nonce}`, maxAge + clockSkew + 30);
  if (!fresh) return fail("replayed");

  return {
    ok: true,
    agentRef: await hmacHex(options.siteSecret, status.owner.toLowerCase()),
    keyid: verified.keyid,
    keyExpiresAt: status.expiresAt,
  };
}

/** In-memory nonce store for a single long-lived process (Node servers, tests). */
export class MemoryNonceStore implements NonceStore {
  private readonly seen = new Map<string, number>();

  async putIfAbsent(nonce: string, ttlSeconds: number): Promise<boolean> {
    const now = Date.now();
    if (this.seen.size > 50_000) {
      for (const [key, until] of this.seen) if (until <= now) this.seen.delete(key);
    }
    const until = this.seen.get(nonce);
    if (until !== undefined && until > now) return false;
    this.seen.set(nonce, now + ttlSeconds * 1000);
    return true;
  }
}
