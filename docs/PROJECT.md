# Closet+ project index

[Product](../PRODUCT.md) · [Architecture and versions](../TECHNICAL.md) · [Code map](CODE_MAP.md) · [Release history](TASK.md)

## Runtime boundaries

|Environment|Client and API|Persistence|
|---|---|---|
|[Cloudflare staging](https://digitalcloset-staging.kaxixi.workers.dev/)|React, TypeScript and Tailwind CSS built with Vite. Workers Static Assets and FastAPI on Python Workers share one HTTPS origin.|D1 for application records and session hashes. Private R2 for uploaded images.|
|Android|Capacitor packages the same UI. Set the HTTPS API origin at build time using [the environment example](../frontend/.env.cloudflare.example).|Uses the configured API and its account permissions.|
|Local Worker|Wrangler serves the build and API on loopback port 8787. Vite can proxy to that port.|Local D1 and R2 simulation with synthetic fixtures. No remote AI binding by default.|
|Legacy rollback|GitHub Pages and Render, or a self-hosted Caddy and Uvicorn stack using Docker Compose.|PostgreSQL through psycopg in [the legacy backend](../backend/app/).|

Cloudflare staging tracks `migration/cloudflare`. Production cutover is pending. Keep synthetic data separate from legacy accounts and images. Only the Worker may use D1, R2 and optional Workers AI bindings on behalf of clients.

## Where to start

- **Run locally** — follow the [Worker setup](backend.md#本地-worker) to build the client, initialize local D1 and launch Wrangler. The default Vite proxy targets the legacy port 8000. See [client configuration](frontend.md) for the Worker override.
- **Change a screen** — start in [routes](../frontend/src/app/routes.tsx), [screens](../frontend/src/app/components/screens/) and [translations](../frontend/src/app/i18n.tsx). Supported languages are Japanese, English and Simplified Chinese.
- **Change a request** — keep [client types](../frontend/src/app/types.ts), [API calls](../frontend/src/app/api.ts), [shared state](../frontend/src/app/app-data.tsx), [Worker routes](../cloudflare/src/main.py) and the [API contract](api.md) consistent. Verify ownership using the authenticated session.
- **Change storage** — review [D1 and R2](database.md) before adding an explicit [migration](../cloudflare/migrations/). The Worker does not run the legacy schema initializer.
- **Check AI availability** — see [deployment conditions](cloudflare-migration.md#ai-stylist). The chat screen can ship without a model binding. Listing messages work independently of AI.
- **Verify a release** — run [browser checks](frontend.md#browser-checks) and [local Worker tests](backend.md#本地-worker). Review the [quality gate](../.github/workflows/quality-gate.yml), [bug policy](../BUG_POLICY.md) and [security guidance](../SECURITY.md).
