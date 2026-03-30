# Project: Closet+

## Overview
Closet+ is a mobile-first digital wardrobe and second-hand clothing marketplace.

The active product implementation uses:

- Frontend: React + Vite + TypeScript
- Backend: FastAPI (Python)
- Database: PostgreSQL

## Repository Layout

- `frontend/`: web app source and frontend tooling
- `backend/`: FastAPI app and PostgreSQL integration
- `docs/`: external memory, project index, and operating notes

## Frontend

### Location
- `frontend/src/`

### Important files
- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/app/i18n.tsx`
- `frontend/src/app/api.ts`
- `frontend/src/app/app-data.tsx`
- `frontend/src/app/types.ts`

### Main screens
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

## Backend

### Location
- `backend/main.py`
- `backend/requirements.txt`
- `backend/app/`

### Responsibilities
- initialize PostgreSQL schema
- seed initial data
- expose REST endpoints
- persist state changes for app interactions

## Product Constraints
- `frontend/src/` is the source of truth for UI work
- do not reintroduce frontend mock data as persistent state
- use API-backed interactions for persisted features
- use i18n resources for screen text
- keep PostgreSQL credentials out of Git-tracked files

## Environment Notes
- Conda installation: `/Users/kaxixi/miniconda3`
- preferred backend environment: `digitalcloset`

## Dev Run Paths

### Frontend
```bash
cd frontend
npm run dev
```

### Backend
```bash
docker compose up db -d
source ~/miniconda3/etc/profile.d/conda.sh
conda activate digitalcloset
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```
