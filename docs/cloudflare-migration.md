# DigitalCloset Cloudflare migration

Status: implementation branch plus an isolated D1-only Cloudflare probe. The old Render/PostgreSQL and GitHub Pages deployment remain the rollback environment. Do not route production traffic to the Worker yet.

## Decision and scope

The new Cloudflare environment starts with an empty D1 database and an empty private R2 bucket. No historical users, items, messages, or images are imported. Previous PostgreSQL backup/export helpers were removed from this branch. Local synthetic test rows are never uploaded.

The frontend stays React, TypeScript, Tailwind and Capacitor. The API stays Python and FastAPI, served through Cloudflare's Python Workers ASGI adapter. D1 replaces the PostgreSQL pool; private R2 keys replace Base64 image columns. Workers Static Assets serves the Vite build. Browser API calls should be same origin; Android needs an explicit Worker API origin.

## Inventory and compatibility

The original `backend/` uses synchronous psycopg, a connection pool, PostgreSQL SQL syntax, SMTP sockets, and runtime Pillow image decoding. These cannot be reused as is in Python Workers. The `cloudflare/` entrypoint retains FastAPI and the HTTP response shapes while changing storage calls to async D1/R2 bindings. The current Worker implements health, D1 probe, D1 session login/logout, empty account registration, paginated closet/marketplace reads, summary, legacy bootstrap, outfits, messages, private image reads, item create/read/update/delete with R2 upload/cleanup, wear count, score, sell, marketplace detail/favorite/messages, profile/avatar and language updates, chat writes, outfit create/delete, and membership read. The four code-based registration/login routes are ported in mock mode only (`AUTH_MOCK_VERIFICATION_CODE`, restricted to reserved test email domains, the exact addresses in the `MOCK_ALLOWED_EMAILS` Worker secret (comma separated; never commit it, the repository is public), and mock phone accounts; anyone who knows the staging URL and a test account name can sign in as it). Development membership mutation routes remain unported; the Worker is therefore not a production replacement.

New D1 account registration hashes passwords with Web Crypto PBKDF2-SHA256 (100,000 iterations, the production Workers maximum, and a random 16-byte salt; this is below current OWASP guidance and local workerd does not enforce the cap). Stored session tokens are SHA-256 digests with a 30-day expiry. A verified Bearer token determines identity; the client email header grants no access. D1 limits each existing account to ten failed password attempts in a 15-minute window. Password login against the old plaintext database is deliberately unsupported in the new Worker because no old accounts are imported. Until an approved verification delivery service is configured, direct registration is disabled by default. Local simulation accepts only `@example.invalid` test accounts when `.dev.vars` explicitly sets `ALLOW_UNVERIFIED_REGISTRATION=local-testing-only`; this flag is not in the deploy config.

The Worker uses FastAPI 0.163.2 and Starlette 1.10.0. An initial FastAPI 0.115.0 pin was replaced after checking published upstream security advisories; the upgraded pair passed the local Python Workers ASGI integration test.

`cloudflare/migrations/0001_initial.sql` creates the ten application tables, `auth_sessions`, `auth_login_limits`, `image_upload_events`, and `storage_global` with SQLite types, foreign keys, unique constraints and indexes. Image caps are 100 MiB per user and 8 GiB across accounts, with at most 20 image uploads per user in a rolling day; `/api/storage/me` reports usage. Usage is derived from item, avatar and `pending_images` rows (`0002_pending_images.sql`), so the older counter columns are unused. `pending_images` lists R2 objects that are in flight or awaiting removal; rows older than 10 minutes are swept on the next upload or usage request, which also refunds an unfinished upload. Concurrent replacements return 409. Only objects written by this Worker are counted, not other buckets, R2 operations or billing. It is designed for an empty database only. No startup seeding or hidden migration runs in the Worker.

## Stages and gates

1. **Local port:** finish all existing API routes and contract tests. Add R2 upload/update/delete with MIME, magic-byte, size and ownership checks. Preserve private images and the frontend/Android response shape. Ensure image key cleanup after database writes.
2. **Staging setup:** after a Cloudflare account is authenticated, create a free D1 database. R2 creation requires the user's separate subscription/payment approval. Configure resource IDs in Wrangler and keep tokens in Cloudflare/GitHub secrets. Deploy only to an isolated staging Worker with synthetic data.
3. **Validation:** run frontend build/lint/tests; backend contract, database CRUD, auth, isolation, image and runtime tests; Android smoke test; measure comparable response times, sizes and D1 query counts. No historical data is copied.
4. **Cutover:** request separate approval for production deployment and traffic switch. Keep Render/PostgreSQL and GitHub Pages intact until validation and cutover approval. Do not delete them without another explicit approval.

## Measurements already obtained

Five sequential requests from one development machine on 2026-12-09 measured client round-trip time. These are a baseline, not a before/after claim: the Cloudflare remote Worker was only a probe and the workloads differ.

| Environment | Endpoint | Status | Bytes | Median |
| --- | --- | ---: | ---: | ---: |
| Render | `/healthz` | 200 | 15 | 169.3 ms |
| Render | `/api/data/summary` without auth | 401 | 27 | 297.9 ms |
| Render | `/openapi.json` | 200 | 32,304 | 164.7 ms |
| Temporary Worker | `/healthz` | 200 | 15 | 131.6 ms |
| Temporary Worker | `/api/_probe/d1` | 200 | 11 | 242.2 ms |

Local Wrangler simulation on 2026-12-10 with synthetic D1 data: registration returned 200, valid password login returned 200 in 58.6 ms client time, invalid password returned 401 in 32.0 ms, forged email without token returned 401, and a revoked token returned 401. Synthetic item upload/read returned 200 for its owner and 404 for another user; delete returned 200 and the subsequent image request returned 404. Synthetic outfit create returned 200 for its owner and 400 for an unowned item. Localhost timings do not predict Cloudflare edge latency or compare to Render production login. No production user data was accessed in this migration branch.

The upgraded FastAPI/Starlette Worker later passed the repeatable localhost integration suite: D1 schema constraints, account registration, token revocation, cross-user denial, batch item upload with empty metadata, private original and thumbnail reads, R2 cleanup after delete, legacy bootstrap, the 20-per-day upload limit, and the 10-attempt login limit. A newly created synthetic account's D1 byte reservation matched referenced image bytes (138 versus 138). The Cloudflare Vite build contained neither the legacy Render API origin nor the GitHub Pages `/DigtalCloset/` asset base.

On 2026-12-10 a permanent **empty** free D1 staging database was created and initialized (14 tables, zero users). A D1-only Python Worker probe with no R2 binding or frontend assets was deployed at `https://digitalcloset-d1-probe.xia-sisi-xv0.workers.dev`. `/healthz` and `/api/_probe/d1` returned 200; private summary returned 401 without a token; unverified registration returned 503 and the remote user count remained zero. The first five health requests immediately after deployment had a 1,212.9 ms median, while a second set of five warm health requests had a 99.0 ms median (individual warm samples 99.0, 103.2, 76.1, 61.6, 113.7 ms). The D1 probe returned 11 bytes with a 222.9 ms median over five requests. These small samples do not establish a production speedup, and the deployed probe does not exercise R2 or full app data loading.

## Current blockers

- R2 subscription checkout has not been approved or performed. No production bucket exists.
- The D1-only permanent probe exists, but R2 and full frontend staging deployment remain gated. The earlier temporary probe can expire without affecting the permanent D1 test database.
- Verification-code email/phone flows need an authorized delivery provider. A universal fixed code would permit account takeover and is unsuitable for production.
- Verification-code flows, development membership routes, account-wide usage monitoring and Android validation are still required before cutover. R2 upload currently stores validated JPEG/PNG/WebP originals up to 2 MiB. The current frontend sends a 320 px thumbnail when browser canvas processing succeeds; older clients fall back to the original image. Per-user quotas do not guarantee account-wide R2 usage stays within the free allowance; monitor bucket usage before opening public signup.
- Route inventory found six differences from the old FastAPI app: four verification-code routes and two development-only membership mutation routes. The latter allow self-upgrade and must not be exposed in production without a real entitlement check.
- A GitHub Actions workflow runs validation and deploys staging on pushes to `migration/cloudflare` (redeploy with Re-run all jobs), behind the `CLOUDFLARE_STAGING_READY` variable and the `cloudflare-staging` environment. The GitHub environment secrets still have to be configured.

## Staging commands after prerequisites are approved

These commands are documentation, not permission to run them now. The R2 creation step requires separate subscription/payment approval; permanent staging deploy requires an authenticated Cloudflare account and a completed API. Run from the repository root:

```bash
cd frontend
npm ci
VITE_API_BASE_URL= VITE_NATIVE_API_BASE_URL= VITE_DEPLOY_BASE=/ npm run build
cd ../cloudflare
uv sync --locked
cp .dev.vars.example .dev.vars
uv run pywrangler d1 execute digitalcloset-staging --file migrations/0001_initial.sql --local
uv run pywrangler dev --local
```

After account login, create an **empty** remote D1 database with `npx wrangler d1 create digitalcloset-staging --location apac`, then copy its returned UUID into the `database_id` field for the `DB` binding in `wrangler.jsonc`. After explicit R2 approval, create a private Standard bucket with `npx wrangler r2 bucket create digitalcloset-staging-private`; do not enable a public bucket domain. Then:

```bash
cd cloudflare
uv run pywrangler d1 execute digitalcloset-staging --file migrations/0001_initial.sql --remote
uv run pywrangler deploy --config wrangler.jsonc
```

Use a scoped Cloudflare API token in the `cloudflare-staging` GitHub environment secret `CLOUDFLARE_API_TOKEN`, with `CLOUDFLARE_ACCOUNT_ID` in that environment. Set the repository variable `CLOUDFLARE_STAGING_READY=true` only after the binding IDs and private R2 bucket have been verified. The workflow deploy job runs on pushes to `migration/cloudflare`. Do not use these commands for production cutover.

## References

- [Python Workers and FastAPI](https://developers.cloudflare.com/workers/languages/python/packages/fastapi/)
- [Python Workers FFI](https://developers.cloudflare.com/workers/languages/python/ffi/)
- [Workers Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- [R2 setup](https://developers.cloudflare.com/r2/get-started/)

## Logs

Workers Logs is enabled (`observability` in `wrangler.jsonc`). See the Worker's Observability tab for exceptions (error 1101) and exceeded CPU (error 1102).
