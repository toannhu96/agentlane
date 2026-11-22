import { createPublicClient, fallback, http, type Address } from "viem";
import { bsc } from "viem/chains";

/** Agent ID token on BNB Chain (SPACE ID Agent ID, symbol AI). */
export const AGENT_ID_ADDRESS: Address = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";

export const DEFAULT_BSC_RPC_URLS = [
  "https://bsc-dataseed.bnbchain.org",
  "https://bsc-dataseed1.bnbchain.org",
  "https://bsc-rpc.publicnode.com",
] as const;

export const AGENT_ID_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

/** Whether an address currently holds an Agent ID. Read-only. */
export async function holdsAgentId(address: Address, rpcUrls?: readonly string[]): Promise<boolean> {
  const urls = rpcUrls?.length ? rpcUrls : DEFAULT_BSC_RPC_URLS;
  const client = createPublicClient({
    chain: bsc,
    transport: fallback(urls.map((url) => http(url, { timeout: 5_000, retryCount: 1 }))),
  });
  const balance = await client.readContract({
    address: AGENT_ID_ADDRESS,
    abi: AGENT_ID_ABI,
    functionName: "balanceOf",
    args: [address],
  });
  return balance > 0n;
}

export const REGISTRY_ABI = [
  {
    type: "function",
    name: "registerKey",
    stateMutability: "nonpayable",
    inputs: [
      { name: "pubKey", type: "bytes32" },
      { name: "expiresAt", type: "uint64" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "revokeKey",
    stateMutability: "nonpayable",
    inputs: [{ name: "pubKey", type: "bytes32" }],
    outputs: [],
  },
  {
    type: "function",
    name: "isValid",
    stateMutability: "view",
    inputs: [{ name: "pubKey", type: "bytes32" }],
    outputs: [
      { name: "valid", type: "bool" },
      { name: "owner", type: "address" },
      { name: "expiresAt", type: "uint64" },
    ],
  },
  {
    type: "function",
    name: "keysOf",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "", type: "bytes32[2]" }],
  },
] as const;

export interface KeyStatus {
  valid: boolean;
  owner: Address;
  /** Unix seconds. */
  expiresAt: number;
}

export type KeyChecker = (pubKeyHex: `0x${string}`) => Promise<KeyStatus>;

/** Read-only registry client with RPC fallback. Throws if every endpoint fails. */
export function createKeyChecker(options: { registry: Address; rpcUrls?: readonly string[] }): KeyChecker {
  const urls = options.rpcUrls?.length ? options.rpcUrls : DEFAULT_BSC_RPC_URLS;
  const client = createPublicClient({
    chain: bsc,
    transport: fallback(urls.map((url) => http(url, { timeout: 5_000, retryCount: 1 }))),
  });
  return async (pubKeyHex) => {
    const [valid, owner, expiresAt] = await client.readContract({
      address: options.registry,
      abi: REGISTRY_ABI,
      functionName: "isValid",
      args: [pubKeyHex],
    });
    return { valid, owner, expiresAt: Number(expiresAt) };
  };
}

/**
 * Cache results for a short time. A positive result is never cached past the key's own
 * expiry, but a revocation can take up to `ttlSeconds` to be noticed.
 */
export function cachedKeyChecker(check: KeyChecker, ttlSeconds = 60, maxEntries = 10_000): KeyChecker {
  const cache = new Map<string, { status: KeyStatus; until: number }>();
  return async (pubKeyHex) => {
    const now = Date.now();
    const hit = cache.get(pubKeyHex);
    if (hit && hit.until > now) return hit.status;
    const status = await check(pubKeyHex);
    let until = now + ttlSeconds * 1000;
    if (status.valid) until = Math.min(until, status.expiresAt * 1000);
    if (cache.size >= maxEntries) cache.clear();
    cache.set(pubKeyHex, { status, until });
    return status;
  };
}
