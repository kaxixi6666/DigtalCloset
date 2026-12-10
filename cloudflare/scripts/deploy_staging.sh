#!/usr/bin/env bash
# Deploy the isolated staging Worker (D1 + private R2) from an already logged-in Wrangler.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .wrangler
exec > >(tee .wrangler/deploy-staging.log) 2>&1

BUCKET=digitalcloset-staging-private
DB=digitalcloset-staging
URL=https://digitalcloset-staging.xia-sisi-xv0.workers.dev
wr() { npx --yes wrangler "$@"; }

echo "== account";  wr whoami
echo "== private R2 bucket"
wr r2 bucket info "$BUCKET" >/dev/null 2>&1 || wr r2 bucket create "$BUCKET"
echo "== D1 schema (idempotent, no data is deleted)"
for file in migrations/*.sql; do wr d1 execute "$DB" --remote --yes --file "$file"; done
wr d1 execute "$DB" --remote --yes --command \
  "SELECT storage_bytes, avatar_bytes FROM users LIMIT 0; SELECT image_bytes FROM closet_items LIMIT 0; SELECT bytes_used FROM storage_global LIMIT 0"
echo "== frontend build"
( cd ../frontend
  [ -d node_modules ] || npm ci
  VITE_API_BASE_URL= VITE_NATIVE_API_BASE_URL= VITE_DEPLOY_BASE=/ npm run build )
if grep -rq "onrender.com" ../frontend/dist; then echo "Build still points at Render; stopping."; exit 1; fi
echo "== deploy"
uv sync --locked
uv run pywrangler deploy --config wrangler.jsonc
echo "== smoke test (expect 200, 200, 401, 503)"
sleep 10
for path in /healthz /api/_probe/d1 /api/data/summary; do
  curl -s -o /dev/null -w "%{http_code} $path\n" "$URL$path"
done
curl -s -o /dev/null -w "%{http_code} /api/auth/register\n" -H 'Content-Type: application/json' \
  -d '{"email":"probe@example.invalid","password":"not-a-real-password"}' "$URL/api/auth/register"
echo "== mock sign-up with a throwaway test account (expect 200, 200, 200, 403)"
post() { curl -s -o /dev/null -w "%{http_code} $1 %{time_total}s\n" -H 'Content-Type: application/json' -d "$2" "$URL$1"; }
EMAIL="smoke-$(date +%s)@example.com"
PASS="$(openssl rand -base64 18)"
post /api/auth/send-register-code "{\"type\":\"email\",\"email\":\"$EMAIL\"}"
post /api/auth/register-with-code "{\"type\":\"email\",\"email\":\"$EMAIL\",\"code\":\"123456\",\"password\":\"$PASS\"}"
post /api/auth/login "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}"
post /api/auth/send-register-code '{"type":"email","email":"someone@gmail.com"}'
echo "== done: $URL"
