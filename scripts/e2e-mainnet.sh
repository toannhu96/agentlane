#!/usr/bin/env bash
# End-to-end test against the deployed AgentKeyRegistry on BNB Chain mainnet.
#
# Runs both Workers locally with `wrangler dev`, pointed at the live contract and public
# BNB Chain RPCs, and drives them with the built CLI. Read-only: it sends no transaction.
# Calls a real Agent ID holder would make are simulated with eth_call.
#
# What it cannot cover: a real registration, which needs an Agent ID holder's wallet.
#
# Usage: pnpm e2e:mainnet   (REGISTRY_ADDRESS overrides the address in deployments/bsc.json)
#        LIVE_DOMAIN=example.com pnpm e2e:mainnet
#          tests the deployed Workers at demo.<domain> (or LIVE_DEMO_HOST) and *.agents.<domain> instead of
#          starting local ones, and also checks the page's security header and that the
#          real Turnstile secret is in use.
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/agentlane-e2e-mainnet.XXXXXX")"
REGISTRY="${REGISTRY_ADDRESS:-$(node -pe "require('$ROOT/deployments/bsc.json').contracts.AgentKeyRegistry.address")}"
RPC_URLS="${RPC_URLS:-https://bsc-rpc.publicnode.com,https://bsc-dataseed.bnbchain.org}"
RPC="${RPC_URLS%%,*}"
DIR_PORT="${DIR_PORT:-8797}"
DEMO_PORT="${DEMO_PORT:-8798}"
LIVE_DOMAIN="${LIVE_DOMAIN:-}"
if [ -n "$LIVE_DOMAIN" ]; then
  DEMO="https://${LIVE_DEMO_HOST:-demo.${LIVE_DOMAIN}}"
  SUFFIX="agents.${LIVE_DOMAIN}"
else
  DEMO="http://127.0.0.1:${DEMO_PORT}"
  SUFFIX="agents.localtest"
fi
NON_HOLDER="0x000000000000000000000000000000000000dEaD"
NOT_HOLDER_SELECTOR="0xea11784e" # NotAgentIdHolder()
WRANGLER="$ROOT/node_modules/.bin/wrangler"
CLI="node $ROOT/packages/cli/dist/cli.js"

PIDS=()
PASSED=0
FAILED=0
cleanup() {
  for pid in "${PIDS[@]:-}"; do [ -n "$pid" ] && kill -- "-$pid" 2>/dev/null; done
  rm -rf "$WORK"
}
trap cleanup EXIT

pass() { PASSED=$((PASSED + 1)); printf 'PASS  %2d  %s\n' "$1" "$2"; }
fail() { FAILED=$((FAILED + 1)); printf 'FAIL  %2d  %s\n         %s\n' "$1" "$2" "$3"; }
check() { if [[ "$3" == *"$4"* ]]; then pass "$1" "$2"; else fail "$1" "$2" "expected \"$4\" in: $3"; fi; }
background() {
  local log="$1" dir="$2"; shift 2
  (cd "$dir" && exec setsid "$@") >"$log" 2>&1 &
  PIDS+=("$!")
}
wait_for() { curl -s -o /dev/null --retry 60 --retry-delay 1 --retry-connrefused -m 5 "$@"; }
http() { curl -s -m 30 -w '\n%{http_code}' "$@" | awk '{a[NR]=$0} END{printf "%s ", a[NR]; for(i=1;i<NR;i++) printf "%s", a[i]; print ""}'; }
# simulate <from> <data>: eth_call against the live registry; prints the result or the revert data
simulate() {
  curl -s -m 30 -H 'content-type: application/json' \
    -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"eth_call\",\"params\":[{\"from\":\"$1\",\"to\":\"$REGISTRY\",\"data\":\"$2\"},\"latest\"]}" "$RPC" |
    node -pe 'const v=JSON.parse(require("fs").readFileSync(0,"utf8")); v.result !== undefined ? "ok "+v.result : "revert "+(v.error && (v.error.data || v.error.message))'
}
calldata() { grep -o -- '--inputData 0x[0-9a-f]*' | cut -d' ' -f2; }

echo "Registry $REGISTRY"
echo "Building CLI..."
(cd "$ROOT/packages/cli" && pnpm -s build >/dev/null) || { echo "CLI build failed"; exit 1; }

echo "Finding a real Agent ID holder..."
HOLDER="$(RPC_URLS="$RPC_URLS" node "$ROOT/scripts/find-agent-id-holder.mjs")" || { echo "Could not find a holder"; exit 1; }
echo "Holder $HOLDER"

if [ -n "$LIVE_DOMAIN" ]; then
  echo "Testing the deployed Workers at $DEMO and *.$SUFFIX"
  directory_url() { echo "https://$1.$SUFFIX/.well-known/http-message-signatures-directory"; }
  directory_get() { http "$(directory_url "$1")"; }
else
  echo "Starting Workers against BNB Chain mainnet..."
  worker_config() {
    mkdir -p "$WORK/$1"
    printf '{ "name": "e2e-mainnet-%s", "main": "%s/apps/%s/src/index.ts", "compatibility_date": "2026-11-01"%s }\n' \
      "$1" "$ROOT" "$2" "${3:-}" >"$WORK/$1/wrangler.jsonc"
  }
  worker_config directory directory
  worker_config demo demo ', "kv_namespaces": [{ "binding": "NONCES", "id": "e2e-mainnet-nonces" }]'
  COMMON=(--ip 127.0.0.1 --var "GATEWAY_SUFFIX:$SUFFIX" --var "REGISTRY_ADDRESS:$REGISTRY" --var "RPC_URLS:$RPC_URLS")
  background "$WORK/directory.log" "$WORK/directory" "$WRANGLER" dev --config "$WORK/directory/wrangler.jsonc" \
    --port "$DIR_PORT" --inspector-port "$((DIR_PORT + 1000))" "${COMMON[@]}"
  background "$WORK/demo.log" "$WORK/demo" "$WRANGLER" dev --config "$WORK/demo/wrangler.jsonc" \
    --port "$DEMO_PORT" --inspector-port "$((DEMO_PORT + 1000))" "${COMMON[@]}" --var "SITE_SECRET:e2e-site-secret" \
    --var "TURNSTILE_SITE_KEY:1x00000000000000000000AA" --var "TURNSTILE_SECRET_KEY:1x0000000000000000000000000000000AA"
  wait_for "http://127.0.0.1:$DIR_PORT/" || { echo "Directory Worker did not start"; cat "$WORK/directory.log"; exit 1; }
  wait_for "$DEMO/" || { echo "Demo Worker did not start"; cat "$WORK/demo.log"; exit 1; }
  directory_get() { http -H "Host: $1.$SUFFIX" "http://127.0.0.1:$DIR_PORT/.well-known/http-message-signatures-directory"; }
fi

export AGENTLANE_HOME="$WORK/home" AGENTLANE_REGISTRY="$REGISTRY" AGENTLANE_GATEWAY="$SUFFIX" AGENTLANE_RPC_URLS="$RPC_URLS"
$CLI init >/dev/null
LABEL="$($CLI status 2>/dev/null | sed -n 's|^Signature-Agent: https://\([a-z2-7]*\)\..*|\1|p')"

echo
check 1 "CLI reads the live registry: new key is not registered" "$($CLI status 2>&1 | tr '\n' ' ')" "On-chain: not registered"
check 2 "wallet-check finds the real holder's Agent ID" "$($CLI wallet-check --from "$HOLDER" 2>&1 | head -1)" "holds an Agent ID"
check 3 "wallet-check reports an address without one" "$($CLI wallet-check --from "$NON_HOLDER" 2>&1 | head -1)" "does NOT hold"
# A 404 (not 503) proves the Worker reached BNB Chain and got an answer from the contract.
check 4 "directory Worker asks the live contract and hides the key" "$(directory_get "$LABEL")" "404 "
check 5 "demo asks unsigned traffic for Turnstile" "$(http -X POST -d 'message=hi' "$DEMO/api/submit")" "403 "
# A 401 key-not-valid (not 503 registry-unavailable) proves the full verify path reached the contract.
check 6 "demo verifies the signature and refuses the unregistered key" \
  "$($CLI fetch "$DEMO/api/submit" -d "message=hello" 2>&1 | tr '\n' ' ')" "key-not-valid"
REGISTER_DATA="$($CLI register --ttl 7d --from "$HOLDER" | calldata)"
check 7 "CLI's registration call succeeds for a real holder (simulated)" "$(simulate "$HOLDER" "$REGISTER_DATA")" "ok 0x"
check 8 "the same call is rejected for an address without an Agent ID" "$(simulate "$NON_HOLDER" "$REGISTER_DATA")" "revert $NOT_HOLDER_SELECTOR"
REVOKE_DATA="$($CLI revoke --from "$HOLDER" | calldata)"
check 9 "revoking a key nobody registered is refused" "$(simulate "$HOLDER" "$REVOKE_DATA")" "revert 0x"

if [ -n "$LIVE_DOMAIN" ]; then
  check 10 "live demo page sends a content security policy" \
    "$(curl -s -m 30 -D - -o /dev/null "$DEMO/" | tr -d '\r' | grep -i '^content-security-policy' | head -1)" "default-src 'none'"
  # Cloudflare's always-pass test secret would accept this; the real one must not.
  check 11 "live demo rejects a fake Turnstile token (real secret in use)" \
    "$(http -X POST -d 'message=hi' -d 'cf-turnstile-response=fake-token' "$DEMO/api/submit")" "403 "
fi

echo
if [ "$FAILED" -ne 0 ] && [ -z "$LIVE_DOMAIN" ]; then
  for log in directory demo; do echo "--- $log Worker log ---"; tail -30 "$WORK/$log.log"; done
fi
echo "$PASSED passed, $FAILED failed"
[ "$FAILED" -eq 0 ]
