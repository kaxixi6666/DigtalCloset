# digitalcloset

Closet+ is a mobile-first digital wardrobe and second-hand clothing marketplace.

This repository contains the active web application, Python API, PostgreSQL setup, and project documentation.

## Repository Structure

```text
digitalcloset/
├── frontend/
├── backend/
├── docs/
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Current Technical Architecture

### Frontend

- Stack: React + Vite + TypeScript
- Styling: utility-first Tailwind classes with custom neutral palette and mobile-first layouts
- Routing: `react-router`
- State:
  - screen-level form state with React hooks such as `useState`
  - shared app data through `AppDataProvider`
  - language state through `I18nProvider`
- API access:
  - shared request helpers in `frontend/src/app/api.ts`
  - `axios` is used for auth form flows such as login and register
- UI coverage:
  - closet
  - item detail
  - add item
  - outfit builder
  - marketplace
  - favorites
  - chat
  - profile
  - settings
  - login
  - register
- Localization:
  - supported languages: English, Simplified Chinese, Japanese
  - system locale detection with English fallback
  - language preference saved locally

Important frontend files:

- `frontend/src/app/App.tsx`
- `frontend/src/app/routes.tsx`
- `frontend/src/app/app-data.tsx`
- `frontend/src/app/i18n.tsx`
- `frontend/src/app/api.ts`
- `frontend/src/app/components/screens/`

### Backend

- Stack: FastAPI + Python
- Database driver: `psycopg` for PostgreSQL
- Current structure: single-file API entry in `backend/main.py`
- Responsibilities:
  - initialize database tables on startup
  - seed starter data
  - expose REST endpoints for all major product flows
  - persist user-facing interactions such as auth, settings, outfits, chat, and marketplace actions

Current backend API areas:

- bootstrap data
- item retrieval and creation
- item deletion and wear count updates
- marketplace listing creation and favorite toggles
- outfit creation
- chat message persistence
- language preference persistence
- login and register

Important backend files:

- `backend/main.py`
- `backend/requirements.txt`
- `backend/Dockerfile`
- `backend/app/`

### Database

- Engine: PostgreSQL
- Local Docker service name: `db`
- Default Docker database:
  - database: `closetplus`
  - user: `closetplus`
- Connection string source: `DATABASE_URL`
- Local default connection string:

```text
postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
```

Current schema areas:

- `users`
- `settings`
- `closet_items`
- `marketplace_listings`
- `outfits`
- `outfit_items`
- `chat_messages`

### Container Architecture

`docker-compose.yml` defines three services:

- `db`: PostgreSQL 16
- `backend`: FastAPI API container
- `frontend`: Vite frontend container

Persistent database storage is provided by the named Docker volume:

- `postgres_data`

## Development Workflow

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
docker compose up db -d
source ~/miniconda3/etc/profile.d/conda.sh
conda activate digitalcloset
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

### Full Stack with Docker

```bash
docker compose up --build
```

Access points:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`
- PostgreSQL: `localhost:5432`

Stop:

```bash
docker compose down
```

## Remote Access

The project is currently set up to support remote access to the development machine through:

- SSH
- Tailscale

This allows the app to be developed or operated from another computer without sitting at the desktop machine directly.

## Documentation

The `docs/` directory acts as external memory and project index:

- `docs/PROJECT.md`
- `docs/api.md`
- `docs/database.md`
- `docs/frontend.md`
- `docs/backend.md`
- `docs/CODE_MAP.md`
- `docs/TASK.md`

## Notes

- Frontend API requests use `/api/*`
- Vite proxies local frontend API calls to `http://127.0.0.1:8000`
- Authentication UI currently stores a local token after successful login
- PostgreSQL credentials should not be committed to Git-tracked config beyond local development defaults
