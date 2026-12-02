import { AGENT_ID_ABI, AGENT_ID_ADDRESS, REGISTRY_ABI, bytesToHex, signatureAgentUrl } from "agent-id-lane-core";
import { encodeFunctionData, type Address } from "viem";
import { generateNonce, sign } from "web-bot-auth";
import { signerFromJWK } from "web-bot-auth/crypto";
import type { StoredKey } from "./keystore.js";

export const MAX_TTL_SECONDS = 30 * 24 * 60 * 60;

/** Parse durations like `12h`, `7d`, `30d` into seconds. */
export function parseTtl(text: string): number {
  const match = /^(\d+)([hd])$/.exec(text.trim());
  if (!match) throw new Error(`Invalid duration "${text}". Use e.g. 12h or 7d.`);
  const seconds = Number(match[1]) * (match[2] === "h" ? 3600 : 86400);
  if (seconds <= 0 || seconds > MAX_TTL_SECONDS) throw new Error("Duration must be between 1h and 30d.");
  return seconds;
}

export interface ContractCall {
  to: Address;
  data: `0x${string}`;
  /** A `baw` command the Agentic Wallet can preview. Execution needs the user's confirmation. */
  previewCommand: string;
}

function call(registry: Address, from: string | undefined, data: `0x${string}`): ContractCall {
  if (from !== undefined && !/^0x[0-9a-fA-F]{40}$/.test(from)) throw new Error("--from is not an address");
  const previewCommand = [
    "baw contract-call preview",
    "--binanceChainId 56",
    `--from ${from ?? "<your Agentic Wallet address>"}`,
    `--to ${registry}`,
    "--value 0",
    `--inputData ${data}`,
    "--json",
  ].join(" ");
  return { to: registry, data, previewCommand };
}

export function buildRegisterCall(args: {
  registry: Address;
  pubKey: Uint8Array;
  ttlSeconds: number;
  from?: string;
  now?: Date;
}): ContractCall & { expiresAt: number } {
  // Leave headroom so the transaction still satisfies the on-chain MAX_TTL bound when mined.
  const ttl = Math.min(args.ttlSeconds, MAX_TTL_SECONDS - 3600);
  const expiresAt = Math.floor((args.now ?? new Date()).getTime() / 1000) + ttl;
  const data = encodeFunctionData({
    abi: REGISTRY_ABI,
    functionName: "registerKey",
    args: [bytesToHex(args.pubKey), BigInt(expiresAt)],
  });
  return { ...call(args.registry, args.from, data), expiresAt };
}

export function buildRevokeCall(args: { registry: Address; pubKey: Uint8Array; from?: string }): ContractCall {
  const data = encodeFunctionData({ abi: REGISTRY_ABI, functionName: "revokeKey", args: [bytesToHex(args.pubKey)] });
  return call(args.registry, args.from, data);
}

/**
 * A harmless call (the Agent ID token's `balanceOf`) for checking that the Agentic Wallet
 * accepts custom contract calls. It is meant to be previewed only, never executed.
 */
export function buildWalletCheckCall(from: string): ContractCall {
  if (!/^0x[0-9a-fA-F]{40}$/.test(from)) throw new Error("--from is not an address");
  const data = encodeFunctionData({ abi: AGENT_ID_ABI, functionName: "balanceOf", args: [from as Address] });
  return call(AGENT_ID_ADDRESS, from, data);
}

/** Add Web Bot Auth headers to a request. The body is not covered by the signature. */
export async function signRequest(
  request: Request,
  key: StoredKey,
  options: { gatewaySuffix: string; lifetimeSeconds?: number; legacyAgentHeader?: boolean; now?: Date },
): Promise<Request> {
  const agentUrl = signatureAgentUrl(key.pubKey, options.gatewaySuffix);
  // Cloudflare's deployed verifier still expects the plain string form; newer drafts use a dictionary.
  const signatureAgent = options.legacyAgentHeader ? `"${agentUrl}"` : `sig1="${agentUrl}"`;
  const headers = new Headers(request.headers);
  headers.set("Signature-Agent", signatureAgent);
  const created = options.now ?? new Date();
  const fields = await sign(new Request(request.url, { method: request.method, headers }), {
    signer: await signerFromJWK(key.jwk),
    created,
    expires: new Date(created.getTime() + (options.lifetimeSeconds ?? 60) * 1000),
    nonce: generateNonce(),
  });
  headers.set("Signature", fields.signature);
  headers.set("Signature-Input", fields.signatureInput);
  return new Request(request, { headers });
}
