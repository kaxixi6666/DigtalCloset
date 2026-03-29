# Project: Closet+

## Purpose
Closet+ is a mobile-first digital wardrobe and second-hand clothing marketplace.

The current codebase is a web app intended to be used as the main product surface and later adapted for app-like deployment. The active implementation path is:

- Frontend: React + Vite + TypeScript
- Backend: FastAPI (Python)
- Database: SQLite

This repository is no longer using the earlier Jetpack Compose exploration as the main path. `src/` is the source of truth for UI work.

## Current Architecture

### Frontend
- Location: `src/`
- Router: `react-router`
- Data layer:
  - `src/app/api.ts`
  - `src/app/app-data.tsx`
  - `src/app/types.ts`
- i18n:
  - `src/app/i18n.tsx`
  - supported languages: `zh`, `en`, `ja`
- Main screens:
  - Closet
  - Item Detail
  - Add Item
  - Outfit Builder
  - Marketplace
  - Favorites
  - Chat
  - Profile
  - Settings
  - Login
  - Register

### Backend
- Location: `backend/`
- Entry point: `backend/main.py`
- Package requirements: `backend/requirements.txt`
- API style: REST
- Storage:
  - SQLite database file: `backend/closet_plus.db`
  - This is runtime data and should not be committed

## Data Flow
- Frontend requests `/api/*`
- Vite dev server proxies `/api` to `http://127.0.0.1:8000`
- FastAPI handles business logic and persistence
- SQLite stores:
  - users
  - settings
  - closet items
  - marketplace listings
  - outfits
  - outfit-item mappings
  - chat messages

## Important Files

### App shell
- `src/app/App.tsx`: wraps i18n provider and app data provider
- `src/app/routes.tsx`: route definitions
- `src/app/components/Root.tsx`: app shell + bottom navigation container
- `src/app/components/BottomNav.tsx`: primary navigation

### State and integration
- `src/app/i18n.tsx`: translations, locale detection, persisted language setting
- `src/app/api.ts`: frontend API client
- `src/app/app-data.tsx`: shared live data context
- `src/app/types.ts`: shared frontend data types

### Backend
- `backend/main.py`: FastAPI app, schema init, seed data, CRUD endpoints

## Current Product Rules
- Use `src/` as the main implementation path
- Do not reintroduce frontend mock data as the source of truth
- Prefer API-backed interactions over local-only state when the feature is persisted
- Keep UI strings in i18n resources, not hardcoded screen text
- Keep backend database files out of Git

## Environment Notes
- Conda is installed at `/Users/kaxixi/miniconda3`
- A dedicated Conda environment was created for this project:
  - `digitalcloset`
- Backend dependencies required:
  - `fastapi`
  - `uvicorn`

## Run Commands

### Frontend
```bash
npm run dev
```

### Backend
```bash
source ~/miniconda3/etc/profile.d/conda.sh
conda activate digitalcloset
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

## Known Reality Check
- The frontend already depends on the backend data API
- If the backend is not running, the frontend cannot fully function
- `backend/closet_plus.db` is generated/updated at runtime
