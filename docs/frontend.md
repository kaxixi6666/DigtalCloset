# Frontend Notes

## Browser checks

Use Node 24 and installed Google Chrome, as in the Ubuntu CI runner. From `frontend/` run

```sh
npm ci
npm run build:browser
npm run test:e2e
npm run test:lhci
```

Rebuild after frontend changes. The browser build replaces local `dist/` using
the Cloudflare root path and same-origin API. Use the normal target build before deployment.
Playwright starts Vite preview on loopback port 4173 and tests desktop and
emulated Pixel 7 sessions with intercepted API requests. It does not verify backend authentication.
Open `playwright-report/index.html` for results.

Lighthouse CI serves the build locally and checks login and registration three
times each. Median performance below 80 fails CI. Accessibility below 90,
LCP above 2.5 seconds and CLS above 0.1 trigger warnings. Local reports are
in `.lighthouseci/lhr-*.html`. Push and pull request runs retain both HTML
reports in the GitHub Actions artifact `browser-reports` for seven days.

## Location
- `frontend/`

## Main Source Tree
- `frontend/src/app/`
- `frontend/src/styles/`

## Frontend Entry Files
- `frontend/index.html`
- `frontend/src/main.tsx`
- `frontend/src/app/App.tsx`
- `frontend/vite.config.ts`
- `frontend/postcss.config.mjs`
- `frontend/tailwind.config.js`

## Frontend Responsibilities
- render app UI
- manage client routing
- call backend REST API
- keep app-level client state in context
- handle i18n

## Important Integration Files
- `frontend/src/app/api.ts`
- `frontend/src/app/app-data.tsx`
- `frontend/src/app/i18n.tsx`
- `frontend/src/app/routes.tsx`

## Main Screen Files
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

## Run
```bash
cd frontend
npm install
npm run dev
```
