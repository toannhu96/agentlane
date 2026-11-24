#!/usr/bin/env bash
# Full-stack local end-to-end test.
#
# Starts a local chain, deploys a mock Agent ID token and the real AgentKeyRegistry, runs
# both Workers with `wrangler dev`, then drives everything through the built CLI and curl.
# Nothing here touches BNB Chain mainnet, a real wallet or a real Cloudflare account.
#
# Usage: pnpm e2e
set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/agentlane-e2e.XXXXXX")"
CHAIN_PORT="${CHAIN_PORT:-8545}"
DIR_PORT="${DIR_PORT:-8787}"
DEMO_PORT="${DEMO_PORT:-8788}"
RPC="http://127.0.0.1:${CHAIN_PORT}"
DEMO="http://127.0.0.1:${DEMO_PORT}"
SUFFIX="agents.localtest"
# Cloudflare's published Turnstile test secret: always passes, any token.
TURNSTILE_TEST_SECRET="1x0000000000000000000000000000000AA"
# Signed requests one agent may make per minute in this run. Checks 7 and 8 use two.
RATE_LIMIT=4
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
# check <number> <description> <actual> <expected substring>
check() { if [[ "$3" == *"$4"* ]]; then pass "$1" "$2"; else fail "$1" "$2" "expected \"$4\" in: $3"; fi; }

background() { # background <logfile> <working dir> <command...>
  local log="$1" dir="$2"; shift 2
  # Own session, so cleanup can stop the command together with everything it spawns.
  (cd "$dir" && exec setsid "$@") >"$log" 2>&1 &
  PIDS+=("$!")
}
wait_for() { curl -s -o /dev/null --retry 60 --retry-delay 1 --retry-connrefused -m 5 "$@"; }
rpc() { curl -s -m 20 -H 'content-type: application/json' -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"$1\",\"params\":$2}" "$RPC"; }
json() { node -pe "const v=JSON.parse(require('fs').readFileSync(0,'utf8')); $1"; }
# send_tx <from> <to> <data>: prints "success", "reverted" or the RPC error
send_tx() {
  local out hash
  out="$(rpc eth_sendTransaction "[{\"from\":\"$1\",\"to\":\"$2\",\"data\":\"$3\"}]")"
  hash="$(echo "$out" | json 'v.result || ""')"
  if [ -z "$hash" ]; then echo "error: $(echo "$out" | json 'v.error && v.error.message')"; return; fi
  rpc eth_getTransactionReceipt "[\"$hash\"]" | json 'v.result.status === "0x1" ? "success" : "reverted"'
}
calldata() { grep -o -- '--inputData 0x[0-9a-f]*' | cut -d' ' -f2; }
# http <curl args...>: prints "<status> <body>"
http() { curl -s -m 20 -w '\n%{http_code}' "$@" | awk '{a[NR]=$0} END{printf "%s ", a[NR]; for(i=1;i<NR;i++) printf "%s", a[i]; print ""}'; }

echo "Building CLI..."
(cd "$ROOT/packages/cli" && pnpm -s build >/dev/null) || { echo "CLI build failed"; exit 1; }

echo "Starting local chain..."
background "$WORK/chain.log" "$ROOT/contracts" npx hardhat node --port "$CHAIN_PORT"
wait_for -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' "$RPC" \
  || { echo "Local chain did not start"; cat "$WORK/chain.log"; exit 1; }

DEPLOY="$(cd "$ROOT/contracts" && npx hardhat run scripts/deploy-local.js --network localhost | tail -1)"
REGISTRY="$(echo "$DEPLOY" | json 'v.registry')"
HOLDER="$(echo "$DEPLOY" | json 'v.holder')"
OUTSIDER="$(rpc eth_accounts '[]' | json 'v.result[1]')"
echo "Registry $REGISTRY, holder $HOLDER"

echo "Starting Workers..."
worker_config() { # worker_config <name> <app dir> [extra json]
  mkdir -p "$WORK/$1"
  printf '{ "name": "e2e-%s", "main": "%s/apps/%s/src/index.ts", "compatibility_date": "2026-11-01"%s }\n' \
    "$1" "$ROOT" "$2" "${3:-}" >"$WORK/$1/wrangler.jsonc"
}
worker_config directory directory
worker_config demo demo ', "kv_namespaces": [{ "binding": "NONCES", "id": "e2e-nonces" }]'
# Registry answers are normally cached for up to 60 seconds; disable that so the revoke
# check sees the change at once.
COMMON=(--ip 127.0.0.1 --var "KEY_CACHE_SECONDS:0" --var "GATEWAY_SUFFIX:$SUFFIX" --var "REGISTRY_ADDRESS:$REGISTRY" --var "RPC_URLS:$RPC")
background "$WORK/directory.log" "$WORK/directory" "$WRANGLER" dev --config "$WORK/directory/wrangler.jsonc" \
  --port "$DIR_PORT" --inspector-port "$((DIR_PORT + 1000))" "${COMMON[@]}"
background "$WORK/demo.log" "$WORK/demo" "$WRANGLER" dev --config "$WORK/demo/wrangler.jsonc" \
  --port "$DEMO_PORT" --inspector-port "$((DEMO_PORT + 1000))" "${COMMON[@]}" --var "SITE_SECRET:e2e-site-secret" --var "AGENT_RATE_LIMIT:$RATE_LIMIT" \
  --var "TURNSTILE_SITE_KEY:1x00000000000000000000AA" --var "TURNSTILE_SECRET_KEY:$TURNSTILE_TEST_SECRET"
wait_for "http://127.0.0.1:$DIR_PORT/" || { echo "Directory Worker did not start"; cat "$WORK/directory.log"; exit 1; }
wait_for "$DEMO/" || { echo "Demo Worker did not start"; cat "$WORK/demo.log"; exit 1; }

export AGENTLANE_HOME="$WORK/home" AGENTLANE_REGISTRY="$REGISTRY" AGENTLANE_GATEWAY="$SUFFIX" AGENTLANE_RPC_URLS="$RPC"
directory() { http -H "Host: $1.$SUFFIX" "http://127.0.0.1:$DIR_PORT/.well-known/http-message-signatures-directory"; }
signed_fetch() { $CLI fetch "$DEMO/api/submit" -d "message=hello" 2>&1 | tr '\n' ' '; }

echo
check 1 "unsigned request is asked for Turnstile" "$(http -X POST -d 'message=hi' "$DEMO/api/submit")" "403 "

$CLI init >/dev/null
LABEL="$($CLI status 2>/dev/null | sed -n 's|^Signature-Agent: https://\([a-z2-7]*\)\..*|\1|p')"
check 2 "signed request with an unregistered key is refused" "$(signed_fetch)" "key-not-valid"
check 3 "directory hides an unregistered key" "$(directory "$LABEL")" "404 "

REGISTER_DATA="$($CLI register --ttl 7d --from "$HOLDER" | calldata)"
check 4 "holder registers the key with the CLI's calldata" "$(send_tx "$HOLDER" "$REGISTRY" "$REGISTER_DATA")" "success"
check 5 "CLI reports the key valid on-chain" "$($CLI status | tr '\n' ' ')" "On-chain: valid"

PUBKEY_X="$(node -pe "JSON.parse(require('fs').readFileSync('$AGENTLANE_HOME/key.json','utf8')).jwk.x")"
check 6 "directory serves the registered key" "$(directory "$LABEL")" "\"x\":\"$PUBKEY_X\""
check 7 "signed request passes without Turnstile" "$(signed_fetch)" '"lane":"agent"'

mapfile -t HEADERS < <($CLI sign "$DEMO/api/submit")
replay() { http -X POST -d 'message=hi' -H "${HEADERS[0]}" -H "${HEADERS[1]}" -H "${HEADERS[2]}" "$DEMO/api/submit"; }
FIRST="$(replay)"; SECOND="$(replay)"
if [[ "$FIRST" == *'"lane":"agent"'* && "$SECOND" == "401 "*replayed* ]]; then pass 8 "replayed signature is refused"
else fail 8 "replayed signature is refused" "first: $FIRST | second: $SECOND"; fi

check 9 "human with a Turnstile token passes" \
  "$(http -X POST -d 'message=hi' -d 'cf-turnstile-response=XXXX.DUMMY.TOKEN.XXXX' "$DEMO/api/submit")" '"lane":"human"'

signed_fetch >/dev/null; signed_fetch >/dev/null # requests three and four
check 10 "agent over its rate limit gets 429" "$(signed_fetch)" "HTTP 429 "

REVOKE_DATA="$($CLI revoke --from "$HOLDER" | calldata)"
REVOKED="$(send_tx "$HOLDER" "$REGISTRY" "$REVOKE_DATA")"
check 11 "revoked key is refused" "$REVOKED $(signed_fetch)" "success HTTP 401 "

$CLI init --force >/dev/null
OUTSIDER_DATA="$($CLI register --ttl 7d --from "$OUTSIDER" | calldata)"
# The node reports the revert by name when it has the contract's debug info, otherwise by
# its 4-byte selector (0xea11784e is NotAgentIdHolder).
REJECTED="$(send_tx "$OUTSIDER" "$REGISTRY" "$OUTSIDER_DATA")"
check 12 "address without an Agent ID cannot register" "${REJECTED//0xea11784e/NotAgentIdHolder}" "NotAgentIdHolder"

echo
if [ "$FAILED" -ne 0 ]; then
  for log in directory demo; do echo "--- $log Worker log ---"; tail -40 "$WORK/$log.log"; done
fi
echo "$PASSED passed, $FAILED failed"
[ "$FAILED" -eq 0 ]
