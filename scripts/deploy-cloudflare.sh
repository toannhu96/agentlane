#!/usr/bin/env bash
# Deploys the key directory and demo Workers to your Cloudflare account.
#
# Run it on your own computer, from the repository root, with wrangler logged in
# (`npx wrangler login`). It is safe to run again.
#
#   bash scripts/deploy-cloudflare.sh <domain>            deploy
#   bash scripts/deploy-cloudflare.sh <domain> --dry-run  rehearse: no Cloudflare calls,
#                                                         config files restored afterwards
#
# <domain> is a zone in your Cloudflare account, e.g. example.com, or a subdomain of one.
# The demo goes to demo.<domain> and the key directory to *.agents.<domain>.
#
# Optional environment variables:
#   ZONE                  the Cloudflare zone, when <domain> is a subdomain of it
#                         (ZONE=example.com bash scripts/deploy-cloudflare.sh lab.example.com)
#   TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY   skip the prompts
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
DOMAIN="${1:-}"
DRY_RUN=false
[ "${2:-}" = "--dry-run" ] && DRY_RUN=true
KV_TITLE="agentlane-demo-NONCES"
CONFIG_FILES=(apps/directory/wrangler.jsonc apps/demo/wrangler.jsonc packages/cli/src/config.ts)

step() { printf '\n==> %s\n' "$*"; }
die() { printf '\nError: %s\n' "$*" >&2; exit 1; }
wrangler() { "$ROOT/node_modules/.bin/wrangler" "$@"; }

[ -n "$DOMAIN" ] || die "usage: bash scripts/deploy-cloudflare.sh <domain> [--dry-run]"
[ $# -le 2 ] || die "unexpected extra arguments"
DOMAIN="$(printf '%s' "$DOMAIN" | tr '[:upper:]' '[:lower:]')"
ZONE="$(printf '%s' "${ZONE:-}" | tr '[:upper:]' '[:lower:]')"
if [ -n "$ZONE" ]; then
  case "$DOMAIN" in
    "$ZONE") DNS_NAME="*.agents" ;;
    *".$ZONE") DNS_NAME="*.agents.${DOMAIN%.$ZONE}" ;;
    *) die "ZONE=$ZONE does not contain $DOMAIN" ;;
  esac
else
  ZONE="$DOMAIN"
  DNS_NAME="*.agents"
fi
REGISTRY="$(node -pe "require('./deployments/bsc.json').contracts.AgentKeyRegistry.address")"

if $DRY_RUN; then
  # Put the config files back however the rehearsal ends.
  BACKUP="$(mktemp -d)"
  for f in "${CONFIG_FILES[@]}"; do mkdir -p "$BACKUP/$(dirname "$f")"; cp "$f" "$BACKUP/$f"; done
  trap 'for f in "${CONFIG_FILES[@]}"; do cp "$BACKUP/$f" "$f"; done; rm -rf "$BACKUP"; echo; echo "Dry run: config files restored."' EXIT
fi

step "Checking prerequisites"
command -v node >/dev/null || die "node is not installed"
command -v pnpm >/dev/null || die "pnpm is not installed (npm install -g pnpm)"
command -v openssl >/dev/null || die "openssl is not installed"
[ -x node_modules/.bin/wrangler ] || die "dependencies missing: run pnpm install first"
# configure.mjs validates the domain; check it now so nothing is created for a bad one.
node scripts/configure.mjs --validate-domain "$DOMAIN" || exit 1
node scripts/configure.mjs --validate-domain "$ZONE" || exit 1
if $DRY_RUN; then
  echo "Dry run: skipping wrangler login check"
else
  wrangler whoami --json >/dev/null 2>&1 || die "wrangler is not logged in: run npx wrangler login"
  wrangler whoami 2>/dev/null | grep -iE "logged in|account" | head -3 || true
fi
echo "Zone     $ZONE"
echo "Registry $REGISTRY"
echo "Demo     https://demo.$DOMAIN"
echo "Gateway  https://<key>.agents.$DOMAIN"

step "KV namespace for replay protection and rate limits"
if $DRY_RUN; then
  KV_ID="0123456789abcdef0123456789abcdef"
  echo "Dry run: using a fake namespace id"
else
  find_kv() { wrangler kv namespace list 2>/dev/null | node -e '
    let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
      const list = JSON.parse(s.slice(s.indexOf("[")));
      const hit = list.find((n) => n.title === process.argv[1]);
      if (hit) console.log(hit.id);
    });' "$KV_TITLE"; }
  KV_ID="$(find_kv)"
  if [ -n "$KV_ID" ]; then
    echo "Reusing $KV_TITLE ($KV_ID)"
  else
    wrangler kv namespace create "$KV_TITLE" >/dev/null
    KV_ID="$(find_kv)"
    [ -n "$KV_ID" ] || die "could not create the KV namespace"
    echo "Created $KV_TITLE ($KV_ID)"
  fi
fi

step "Turnstile widget"
if [ -z "${TURNSTILE_SITE_KEY:-}" ]; then
  if $DRY_RUN; then
    TURNSTILE_SITE_KEY="1x00000000000000000000AA"
    echo "Dry run: using Cloudflare's test site key"
  else
    cat <<MSG
Wrangler cannot create Turnstile widgets, so do this once in the dashboard:
  Cloudflare dashboard > Turnstile > Add widget
  Hostname: demo.$DOMAIN   Widget mode: Managed
It shows a site key and a secret key.
MSG
    read -r -p "Paste the site key (public): " TURNSTILE_SITE_KEY
  fi
fi
if [ -z "${TURNSTILE_SECRET_KEY:-}" ] && ! $DRY_RUN; then
  read -r -s -p "Paste the secret key (hidden): " TURNSTILE_SECRET_KEY
  echo
fi

step "Writing configuration"
node scripts/configure.mjs "$REGISTRY" "$DOMAIN" --kv "$KV_ID" --turnstile-site-key "$TURNSTILE_SITE_KEY" --zone "$ZONE"

step "Deploying the key directory Worker"
if $DRY_RUN; then
  (cd apps/directory && wrangler deploy --dry-run --outdir "$(mktemp -d)" >/dev/null) && echo "Dry run: directory bundles"
else
  (cd apps/directory && wrangler deploy)
fi

step "Deploying the demo Worker"
if $DRY_RUN; then
  (cd apps/demo && wrangler deploy --dry-run --outdir "$(mktemp -d)" >/dev/null) && echo "Dry run: demo bundles"
else
  (cd apps/demo && wrangler deploy)
fi

step "Setting the demo's secrets"
if $DRY_RUN; then
  echo "Dry run: skipping TURNSTILE_SECRET_KEY and SITE_SECRET"
else
  printf '%s' "$TURNSTILE_SECRET_KEY" | (cd apps/demo && wrangler secret put TURNSTILE_SECRET_KEY >/dev/null)
  unset TURNSTILE_SECRET_KEY
  echo "TURNSTILE_SECRET_KEY set"
  # Set once: changing it would give every agent a new pseudonym and reset their limits.
  if (cd apps/demo && wrangler secret list 2>/dev/null) | grep -q '"SITE_SECRET"'; then
    echo "SITE_SECRET already set, kept"
  else
    openssl rand -hex 32 | (cd apps/demo && wrangler secret put SITE_SECRET >/dev/null)
    echo "SITE_SECRET set (random, never shown)"
  fi
fi

PROBE_LABEL="$(node -e 'const a="abcdefghijklmnopqrstuvwxyz234567";let s="";for(let i=0;i<51;i++)s+=a[Math.floor(Math.random()*32)];console.log(s+"a")')"
PROBE="https://$PROBE_LABEL.agents.$DOMAIN/.well-known/http-message-signatures-directory"

step "DNS for the key directory"
if $DRY_RUN; then
  echo "Dry run: skipping DNS check"
else
  if curl -s -m 10 "$PROBE" | grep -q "Key not registered"; then
    echo "Wildcard record already works"
  else
    cat <<MSG
Add this record once in the dashboard (Cloudflare > $ZONE > DNS > Add record):
  Type: AAAA   Name: $DNS_NAME   IPv6 address: 100::   Proxy status: Proxied
The address is never used; the Worker answers every request.
MSG
    read -r -p "Press Enter once the record is saved... " _
    echo "Waiting for it to work (up to 3 minutes)..."
    ok=false
    for _ in $(seq 1 36); do
      if curl -s -m 10 "$PROBE" | grep -q "Key not registered"; then ok=true; break; fi
      sleep 5
    done
    $ok && echo "Key directory reachable" || echo "WARNING: key directory not reachable yet; DNS may need longer. Re-run this script later."
  fi
fi

step "Smoke test"
if $DRY_RUN; then
  echo "Dry run: skipping live checks"
else
  DEMO="https://demo.$DOMAIN"
  for _ in $(seq 1 24); do curl -s -o /dev/null -m 10 "$DEMO/" && break; sleep 5; done
  page="$(curl -s -m 15 -o /dev/null -w '%{http_code}' "$DEMO/")"
  csp="$(curl -s -m 15 -D - -o /dev/null "$DEMO/" | grep -ci '^content-security-policy' || true)"
  unsigned="$(curl -s -m 15 -o /dev/null -w '%{http_code}' -X POST -d message=hi "$DEMO/api/submit")"
  bogus="$(curl -s -m 15 -o /dev/null -w '%{http_code}' -X POST -d message=hi -d cf-turnstile-response=bogus "$DEMO/api/submit")"
  echo "demo page:              $page (want 200), security policy header: $csp (want 1)"
  echo "unsigned request:       $unsigned (want 403)"
  echo "fake Turnstile token:   $bogus (want 403)"
fi

step "Summary (paste this back)"
cat <<MSG
domain:    $DOMAIN
zone:      $ZONE
demo:      https://demo.$DOMAIN
gateway:   agents.$DOMAIN
registry:  $REGISTRY
kv:        $KV_ID
site key:  $TURNSTILE_SITE_KEY
MSG
$DRY_RUN || printf '\nCommit the updated config files:\n  git add %s && git commit -m "Configure Cloudflare deployment" && git push\n' "${CONFIG_FILES[*]}"
