#!/usr/bin/env node
// Writes the deployed registry address and your domain into every place that needs them.
//
//   node scripts/configure.mjs <registry address> <domain> [--kv <namespace id>] [--turnstile-site-key <key>] [--zone <zone>]
//   node scripts/configure.mjs --check
//
// --zone is the Cloudflare zone that holds <domain>. Without it, an existing zone_name in
// apps/directory/wrangler.jsonc is kept when <domain> is that zone or a subdomain of it;
// otherwise the zone is <domain> itself.
//
// Safe to run again with new values.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILES = {
  directory: "apps/directory/wrangler.jsonc",
  demo: "apps/demo/wrangler.jsonc",
  cli: "packages/cli/src/config.ts",
};
const read = (file) => readFileSync(join(root, file), "utf8");

function current() {
  const pick = (text, pattern) => pattern.exec(text)?.[1] ?? null;
  const directory = read(FILES.directory);
  const demo = read(FILES.demo);
  const cli = read(FILES.cli);
  return {
    [FILES.directory]: {
      registry: pick(directory, /"REGISTRY_ADDRESS":\s*"([^"]*)"/),
      gateway: pick(directory, /"GATEWAY_SUFFIX":\s*"([^"]*)"/),
      zone: pick(directory, /"zone_name":\s*"([^"]*)"/),
    },
    [FILES.demo]: {
      registry: pick(demo, /"REGISTRY_ADDRESS":\s*"([^"]*)"/),
      gateway: pick(demo, /"GATEWAY_SUFFIX":\s*"([^"]*)"/),
      kv: pick(demo, /"binding":\s*"NONCES",\s*"id":\s*"([^"]*)"/),
      route: pick(demo, /"pattern":\s*"([^"]*)",\s*"custom_domain"/),
      turnstileSiteKey: pick(demo, /"TURNSTILE_SITE_KEY":\s*"([^"]*)"/),
    },
    [FILES.cli]: {
      registry: pick(cli, /const DEFAULT_REGISTRY: Address \| null = (?:"([^"]*)"|null);/),
      gateway: pick(cli, /const DEFAULT_GATEWAY_SUFFIX: string \| null = (?:"([^"]*)"|null);/),
    },
  };
}

/** Replace exactly one match, or fail loudly so a changed file is never half-configured. */
function replaceOnce(text, pattern, replacement, what) {
  const matches = text.match(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g"));
  if (!matches || matches.length !== 1) throw new Error(`Expected exactly one ${what}, found ${matches?.length ?? 0}`);
  return text.replace(pattern, replacement);
}

function validateDomain(input) {
  const domain = input.toLowerCase();
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(domain)) {
    throw new Error("Domain must be a plain hostname such as example.org");
  }
  if (/binance|bnb/.test(domain)) throw new Error('The hackathon rules forbid "Binance" or "BNB" in the domain');
  return domain;
}

function main(argv) {
  if (argv[0] === "--validate-domain") {
    validateDomain(argv[1] ?? "");
    return;
  }
  if (argv[0] === "--check") {
    console.log(JSON.stringify(current(), null, 2));
    return;
  }
  const options = { "--kv": null, "--turnstile-site-key": null, "--zone": null };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] in options) {
      if (argv[i + 1] === undefined) throw new Error(`${argv[i]} needs a value`);
      options[argv[i]] = argv[++i];
    } else positional.push(argv[i]);
  }
  const kv = options["--kv"];
  const siteKey = options["--turnstile-site-key"];
  const [registry, domainArg] = positional;
  if (!registry || !domainArg || positional.length > 2) {
    throw new Error(
      "Usage: node scripts/configure.mjs <registry address> <domain> [--kv <namespace id>] [--turnstile-site-key <key>] [--zone <zone>]",
    );
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(registry) || /^0x0{40}$/.test(registry)) {
    throw new Error("Registry must be a non-zero 0x address");
  }
  const domain = validateDomain(domainArg);
  if (kv !== null && !/^[0-9a-f]{32}$/.test(kv)) throw new Error("--kv must be a 32-character namespace id");
  if (siteKey !== null && !/^[0-9A-Za-z_-]{10,100}$/.test(siteKey)) throw new Error("--turnstile-site-key looks wrong");
  const gateway = `agents.${domain}`;

  let directory = read(FILES.directory);
  const inZone = (zone) => domain === zone || domain.endsWith(`.${zone}`);
  let zone;
  if (options["--zone"] !== null) {
    zone = validateDomain(options["--zone"]);
    if (!inZone(zone)) throw new Error(`--zone ${zone} does not contain ${domain}`);
  } else {
    const existing = /"zone_name":\s*"([^"]*)"/.exec(directory)?.[1]?.toLowerCase();
    zone = existing && inZone(existing) ? existing : domain;
  }
  directory = replaceOnce(directory, /"REGISTRY_ADDRESS":\s*"[^"]*"/, `"REGISTRY_ADDRESS": "${registry}"`, "REGISTRY_ADDRESS");
  directory = replaceOnce(directory, /"GATEWAY_SUFFIX":\s*"[^"]*"/, `"GATEWAY_SUFFIX": "${gateway}"`, "GATEWAY_SUFFIX");
  directory = replaceOnce(
    directory,
    /"routes":\s*\[\{[^\]]*\}\]/,
    `"routes": [{ "pattern": "*.${gateway}/*", "zone_name": "${zone}" }]`,
    "routes entry",
  );
  directory = replaceOnce(directory, /wildcard DNS record: \S+/, `wildcard DNS record: *.${gateway}`, "DNS comment");

  let demo = read(FILES.demo);
  demo = replaceOnce(demo, /"REGISTRY_ADDRESS":\s*"[^"]*"/, `"REGISTRY_ADDRESS": "${registry}"`, "REGISTRY_ADDRESS");
  demo = replaceOnce(demo, /"GATEWAY_SUFFIX":\s*"[^"]*"/, `"GATEWAY_SUFFIX": "${gateway}"`, "GATEWAY_SUFFIX");
  demo = replaceOnce(
    demo,
    /("pattern":\s*)"[^"]*"(,\s*"custom_domain")/,
    `$1"demo.${domain}"$2`,
    "demo custom-domain route",
  );
  if (kv !== null) {
    demo = replaceOnce(demo, /("binding":\s*"NONCES",\s*"id":\s*)"[^"]*"/, `$1"${kv}"`, "NONCES namespace");
  }
  if (siteKey !== null) {
    demo = replaceOnce(demo, /"TURNSTILE_SITE_KEY":\s*"[^"]*"/, `"TURNSTILE_SITE_KEY": "${siteKey}"`, "TURNSTILE_SITE_KEY");
  }

  let cli = read(FILES.cli);
  cli = replaceOnce(
    cli,
    /const DEFAULT_REGISTRY: Address \| null = (?:"[^"]*"|null);/,
    `const DEFAULT_REGISTRY: Address | null = "${registry}";`,
    "DEFAULT_REGISTRY",
  );
  cli = replaceOnce(
    cli,
    /const DEFAULT_GATEWAY_SUFFIX: string \| null = (?:"[^"]*"|null);/,
    `const DEFAULT_GATEWAY_SUFFIX: string | null = "${gateway}";`,
    "DEFAULT_GATEWAY_SUFFIX",
  );

  // Write only after every replacement succeeded.
  writeFileSync(join(root, FILES.directory), directory);
  writeFileSync(join(root, FILES.demo), demo);
  writeFileSync(join(root, FILES.cli), cli);
  console.log(`Configured registry ${registry} and gateway ${gateway} in:`);
  for (const file of Object.values(FILES)) console.log(`  ${file}`);
  console.log(`Cloudflare zone: ${zone}`);
  console.log(`Demo site: https://demo.${domain}`);
  if (kv === null) console.log("Note: the demo KV namespace id is unchanged. Pass --kv <id> once you have created it.");
  if (siteKey === null) console.log("Note: the Turnstile site key is unchanged. Pass --turnstile-site-key <key>.");
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exitCode = 1;
}
