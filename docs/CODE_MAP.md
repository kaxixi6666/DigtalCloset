# Code Map

## Top Level
- `frontend/`: frontend application
- `cloudflare/` — staging Worker, D1 migrations and R2 bindings
- `backend/` — legacy FastAPI and PostgreSQL
- `docs/`: project memory and technical notes
- `guidelines/`: imported reference material

## Frontend Code Map

### Core app
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/app/api.ts`
- `frontend/src/app/app-data.tsx`
- `frontend/src/app/i18n.tsx`
- `frontend/src/app/types.ts`

### Data and media
- [Currency conversion](../frontend/src/app/currency.ts)
- [Session storage](../frontend/src/app/auth.ts)
- [Image compression](../frontend/src/app/components/items/item-image.ts) and [authenticated rendering](../frontend/src/app/components/items/ProtectedImage.tsx)

### Layout
- [Browser breakpoints and layout rules](../frontend/src/styles/workspace.css)
- [Desktop add-item drawer](../frontend/src/app/components/screens/AddItemDrawer.tsx) reuses the standalone form.
- `frontend/src/app/components/Root.tsx`
- `frontend/src/app/components/BottomNav.tsx`

### Screens
- `frontend/src/app/components/screens/ClosetScreen.tsx`
- `frontend/src/app/components/screens/ItemDetailScreen.tsx`
- `frontend/src/app/components/screens/AddItemScreen.tsx`
- `frontend/src/app/components/screens/OutfitScreen.tsx`
- `frontend/src/app/components/screens/MarketplaceScreen.tsx`
- `frontend/src/app/components/screens/FavoritesScreen.tsx`
- `frontend/src/app/components/screens/ChatScreen.tsx`
- `frontend/src/app/components/screens/ProfileScreen.tsx`
- `frontend/src/app/components/screens/SettingsScreen.tsx`
- `frontend/src/app/components/screens/LoginScreen.tsx`
- `frontend/src/app/components/screens/RegisterScreen.tsx`

## Cloudflare and verification
- [Worker dependencies](../cloudflare/pyproject.toml) · [Python lock](../cloudflare/uv.lock) · [Frontend lock](../frontend/package-lock.json)
- [AI Stylist deployment check](../cloudflare/scripts/staging_config.py) · [Quota and picks schema](../cloudflare/migrations/0003_stylist.sql) · [Isolation and quota tests](../cloudflare/tests/test_stylist.py)
- [Android configuration](../frontend/capacitor.config.json) · [Android SDK versions](../frontend/android/variables.gradle)
- [Request routing, ASGI and API](../cloudflare/src/main.py) · [Password hashing](../cloudflare/src/security.py)
- [Bindings and assets](../cloudflare/wrangler.jsonc) · [D1 migrations](../cloudflare/migrations/) · [Worker tests](../cloudflare/tests/)
- [Browser sessions and closet tests](../frontend/e2e/session.spec.ts) · [Lighthouse budgets](../frontend/lighthouserc.cjs)
- [CI](../.github/workflows/ci.yml) · [Quality gate](../.github/workflows/quality-gate.yml) · [Staging deployment](../.github/workflows/cloudflare.yml)
- [Bug triage](../BUG_POLICY.md) · [Private security reports](../SECURITY.md) · [Migration status](cloudflare-migration.md)

## Legacy backend
- `backend/main.py`: application entry point
- `backend/requirements.txt`: backend dependencies
- `backend/app/`: routers, services, db.py and init_db.py
- `docker-compose.yml`: local PostgreSQL, backend, and frontend services

## Documentation Map
- [Product scope](../PRODUCT.md) · [System architecture](../TECHNICAL.md) · [Deployment boundaries](cloudflare-migration.md)
- `docs/PROJECT.md`: project overview and architecture
- `docs/TASK.md`: active memory and current work state
- `docs/api.md`: API index
- `docs/database.md`: database notes
- `docs/frontend.md`: frontend-specific notes
- `docs/backend.md`: backend-specific notes
- `docs/CODE_MAP.md`: quick navigation map
