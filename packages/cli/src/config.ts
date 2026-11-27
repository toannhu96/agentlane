import { homedir } from "node:os";
import { join } from "node:path";
import type { Address } from "viem";

export interface Config {
  /** AgentKeyRegistry address on BNB Chain. */
  registry: Address | null;
  /** Hostname suffix of the key directory gateway. */
  gatewaySuffix: string | null;
  rpcUrls: string[];
  /** Directory holding the signing key. */
  home: string;
}

// The deployed registry (deployments/bsc.json). The gateway is set once the Workers are
// deployed (scripts/configure.mjs). Environment variables override both.
const DEFAULT_REGISTRY: Address | null = "0xAc869a8a4e9E1E42dE4B3f3e460cF00526536156";
const DEFAULT_GATEWAY_SUFFIX: string | null = "agents.agentlane.mermail.app";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const registry = (env.AGENTLANE_REGISTRY as Address | undefined) ?? DEFAULT_REGISTRY;
  if (registry && !/^0x[0-9a-fA-F]{40}$/.test(registry)) throw new Error("AGENTLANE_REGISTRY is not an address");
  return {
    registry,
    gatewaySuffix: env.AGENTLANE_GATEWAY ?? DEFAULT_GATEWAY_SUFFIX,
    rpcUrls: env.AGENTLANE_RPC_URLS ? env.AGENTLANE_RPC_URLS.split(",").map((u) => u.trim()) : [],
    home: env.AGENTLANE_HOME ?? join(homedir(), ".agentlane"),
  };
}

export function requireSetting<T>(value: T | null, name: string): T {
  if (value === null) throw new Error(`${name} is not configured. Set the ${name} environment variable.`);
  return value;
}
