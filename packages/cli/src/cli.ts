import { parseArgs } from "node:util";
import { bytesToHex, createKeyChecker, holdsAgentId, signatureAgentUrl } from "agent-id-lane-core";
import { buildRegisterCall, buildRevokeCall, buildWalletCheckCall, parseTtl, signRequest } from "./actions.js";
import { loadConfig, requireSetting } from "./config.js";
import { generateKey, loadKey, saveKey } from "./keystore.js";

const HELP = `agentlane - prove your agent's web requests come from an Agent ID holder

Commands
  wallet-check --from A          Check that address A holds an Agent ID (read-only)
  init [--force]                 Create a signing key on this machine
  register [--ttl 7d] [--from A] Print the contract call that registers your key
  revoke [--from A]              Print the contract call that revokes your key
  status                         Show your key and whether it is valid on-chain
  fetch <url> [-X M] [-H k:v] [-d body] [--legacy-agent-header]
                                 Send a signed request
  sign <url> [--legacy-agent-header]
                                 Print the signature headers for a request to <url>

register and revoke never send a transaction. They print a "baw contract-call preview"
command for your Agentic Wallet; you review the preview and confirm it yourself.
`;

async function requireKey(home: string) {
  const key = await loadKey(home);
  if (!key) throw new Error('No signing key found. Run "agentlane init" first.');
  return key;
}

async function main(argv: string[]): Promise<void> {
  const [command, ...rest] = argv;
  const config = loadConfig();

  switch (command) {
    case "init": {
      const { values } = parseArgs({ args: rest, options: { force: { type: "boolean" } } });
      if (!values.force && (await loadKey(config.home))) {
        throw new Error("A key already exists. Use --force to replace it (the old one is kept as key.json.previous).");
      }
      const key = await generateKey();
      const path = await saveKey(config.home, key, { overwrite: values.force });
      console.log(`Created signing key at ${path}`);
      console.log(`Public key: ${bytesToHex(key.pubKey)}`);
      console.log('Next: run "agentlane register".');
      return;
    }
    case "register": {
      const { values } = parseArgs({
        args: rest,
        options: { ttl: { type: "string", default: "7d" }, from: { type: "string" } },
      });
      const key = await requireKey(config.home);
      const registry = requireSetting(config.registry, "AGENTLANE_REGISTRY");
      const result = buildRegisterCall({ registry, pubKey: key.pubKey, ttlSeconds: parseTtl(values.ttl), from: values.from });
      console.log(`Registers key ${bytesToHex(key.pubKey)} until ${new Date(result.expiresAt * 1000).toISOString()}.`);
      console.log("Requires Developer Mode in the Binance App. Preview, review, then confirm:\n");
      console.log(result.previewCommand);
      return;
    }
    case "revoke": {
      const { values } = parseArgs({ args: rest, options: { from: { type: "string" } } });
      const key = await requireKey(config.home);
      const registry = requireSetting(config.registry, "AGENTLANE_REGISTRY");
      const result = buildRevokeCall({ registry, pubKey: key.pubKey, from: values.from });
      console.log(`Revokes key ${bytesToHex(key.pubKey)} permanently. Preview, review, then confirm:\n`);
      console.log(result.previewCommand);
      return;
    }
    case "status": {
      const key = await requireKey(config.home);
      console.log(`Public key: ${bytesToHex(key.pubKey)}`);
      if (config.gatewaySuffix) console.log(`Signature-Agent: ${signatureAgentUrl(key.pubKey, config.gatewaySuffix)}`);
      const registry = requireSetting(config.registry, "AGENTLANE_REGISTRY");
      const status = await createKeyChecker({ registry, rpcUrls: config.rpcUrls })(bytesToHex(key.pubKey));
      if (status.expiresAt === 0) console.log("On-chain: not registered");
      else {
        console.log(`On-chain: ${status.valid ? "valid" : "NOT valid"}, owner ${status.owner}`);
        console.log(`Expires: ${new Date(status.expiresAt * 1000).toISOString()}`);
      }
      return;
    }
    case "fetch": {
      const { values, positionals } = parseArgs({
        args: rest,
        allowPositionals: true,
        options: {
          method: { type: "string", short: "X" },
          header: { type: "string", short: "H", multiple: true },
          data: { type: "string", short: "d" },
          "legacy-agent-header": { type: "boolean" },
        },
      });
      const url = positionals[0];
      if (!url) throw new Error("Usage: agentlane fetch <url>");
      const key = await requireKey(config.home);
      const gatewaySuffix = requireSetting(config.gatewaySuffix, "AGENTLANE_GATEWAY");
      const headers = new Headers();
      for (const line of values.header ?? []) {
        const i = line.indexOf(":");
        if (i < 1) throw new Error(`Invalid header "${line}"`);
        headers.append(line.slice(0, i).trim(), line.slice(i + 1).trim());
      }
      const method = values.method ?? (values.data === undefined ? "GET" : "POST");
      const request = new Request(url, { method, headers, body: values.data });
      const signed = await signRequest(request, key, {
        gatewaySuffix,
        legacyAgentHeader: values["legacy-agent-header"],
      });
      // A signature is single-use and bound to one host, so a redirect is reported, not followed.
      const response = await fetch(new Request(signed, { redirect: "manual" }));
      console.error(`HTTP ${response.status}`);
      const location = response.headers.get("location");
      if (location) console.error(`Redirects to ${location}. Run fetch again with that URL.`);
      process.stdout.write(await response.text());
      if (!response.ok) process.exitCode = 1;
      return;
    }
    case "wallet-check": {
      const { values } = parseArgs({ args: rest, options: { from: { type: "string" } } });
      if (!values.from) throw new Error("Usage: agentlane wallet-check --from <your Agentic Wallet address>");
      const check = buildWalletCheckCall(values.from);
      const holds = await holdsAgentId(values.from as `0x${string}`, config.rpcUrls);
      console.log(`Address ${values.from} ${holds ? "holds an Agent ID." : "does NOT hold an Agent ID."}`);
      console.log("\nTo check that your wallet accepts custom contract calls, preview this harmless");
      console.log("read-only call. Preview only: do not run execute.\n");
      console.log(check.previewCommand);
      if (!holds) process.exitCode = 1;
      return;
    }
    case "sign": {
      const { values, positionals } = parseArgs({
        args: rest,
        allowPositionals: true,
        options: { "legacy-agent-header": { type: "boolean" } },
      });
      const url = positionals[0];
      if (!url) throw new Error("Usage: agentlane sign <url>");
      const key = await requireKey(config.home);
      const gatewaySuffix = requireSetting(config.gatewaySuffix, "AGENTLANE_GATEWAY");
      const signed = await signRequest(new Request(url), key, {
        gatewaySuffix,
        legacyAgentHeader: values["legacy-agent-header"],
      });
      // Valid for 60 seconds and for one use: the site rejects a repeated nonce.
      for (const name of ["Signature-Agent", "Signature-Input", "Signature"]) {
        console.log(`${name}: ${signed.headers.get(name)}`);
      }
      return;
    }
    case undefined:
    case "help":
    case "--help":
    case "-h":
      console.log(HELP);
      return;
    default:
      throw new Error(`Unknown command "${command}". Run "agentlane help".`);
  }
}

main(process.argv.slice(2)).catch((err: unknown) => {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
