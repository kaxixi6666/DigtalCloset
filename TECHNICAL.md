# Technical Overview

## Current Technical Architecture

### Frontend

- Stack: React + Vite + TypeScript
- Mobile packaging: Capacitor with Android project scaffolding in `frontend/android`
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
- `frontend/capacitor.config.json`
- `frontend/android/`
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

- `caddy`: public web entrypoint that serves the built frontend and proxies API traffic
- `db`: PostgreSQL 16
- `backend`: FastAPI API container

Persistent database storage is provided by the named Docker volume:

- `postgres_data`

### CI/CD Architecture

The repository includes GitHub Actions workflows for continuous integration and continuous deployment.

- CI workflow: `.github/workflows/ci.yml`
  - installs frontend dependencies
  - builds the Vite frontend
  - installs backend dependencies
  - validates the FastAPI entry module with `py_compile`
  - validates the Docker Compose configuration
- CD workflow: `.github/workflows/deploy.yml`
  - runs only after the CI workflow succeeds for a push to `main`
  - joins your Tailscale network from the GitHub Actions runner by using a Tailscale OAuth client
  - copies the repository to the remote machine over SSH with `rsync`
  - runs `docker compose up -d --build` on the remote machine

## Development Workflow

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Android Packaging with Capacitor

The frontend can still run as a normal web app, and the same built assets can also be packaged as an Android app through Capacitor.

Common commands:

```bash
cd frontend
npm run android:sync
npm run android:open
```

Workflow:

1. `npm run android:sync` builds the Vite app and copies the web assets into `frontend/android`
2. `npm run android:open` opens the generated Android project in Android Studio
3. In Android Studio, use `Build > Build Bundle(s) / APK(s) > Build APK(s)` or create an AAB for Play Store distribution

API configuration for native builds:

- Web builds can continue using relative `/api/*` requests
- Native Capacitor builds need an absolute backend base URL because `/api/*` does not automatically resolve to the remote server inside the Android WebView
- Set `VITE_NATIVE_API_BASE_URL` before running `npm run android:sync`
- Example: `VITE_NATIVE_API_BASE_URL=http://puritsdlab`
- Example file: `frontend/.env.production.example`

### Backend

```bash
docker compose up db -d
source ~/miniconda3/etc/profile.d/conda.sh
conda activate digitalcloset
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Render deployment notes:

- Blueprint file: `render.yaml`
- Backend root directory on Render: `backend`
- Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
- Health check path: `/healthz`
- Set `CORS_ALLOW_ORIGINS` to the deployed Netlify frontend origin
- Set Netlify `VITE_API_BASE_URL` to the deployed Render backend origin

### Full Stack with Docker

```bash
docker compose up --build
```

Access points:

- App entrypoint: `http://localhost`
- Backend API inside Docker: `backend:8000`
- PostgreSQL: `localhost:5432`

For a real hostname, set `APP_DOMAIN` before `docker compose up -d --build`.

Example:

```bash
export APP_DOMAIN=closet.example.com
docker compose up -d --build
```

For GitHub Actions deployment, set the repository variable `APP_DOMAIN` to the same hostname.

With a real domain pointed at the server, Caddy will serve the site on HTTPS automatically.

Stop:

```bash
docker compose down
```

## Remote Access

The project is set up to support remote access to the development machine through:

- SSH
- Tailscale

## CI/CD Setup

To enable automatic deployment from GitHub Actions, configure the following repository secrets:

- `DEPLOY_HOST`: remote private deployment host, such as a MagicDNS hostname or other private hostname
- `DEPLOY_USER`: remote Linux username
- `DEPLOY_SSH_KEY`: private SSH key used by GitHub Actions to connect to the server
- `TS_OAUTH_CLIENT_ID`: Tailscale OAuth client ID
- `TS_OAUTH_SECRET`: Tailscale OAuth client secret

Optional repository variables:

- `DEPLOY_PORT`: SSH port, defaults to `22`
- `DEPLOY_PATH`: remote project path, defaults to `~/digitalcloset`
- `TAILSCALE_TAGS`: tags assigned to the ephemeral GitHub Actions node, defaults to `tag:ci`
- `APP_DOMAIN`: public hostname for the app, such as `closet.example.com`

Deployment host guidance:

- prefer a private MagicDNS hostname or another private hostname over exposing a raw machine IP
- keep deployment traffic inside the Tailscale network when possible
- avoid documenting or hardcoding personal desktop IP addresses in repository files

Remote machine requirements:

- Docker and Docker Compose plugin installed
- remote user can run `docker compose` without interactive sudo
- the target path exists or can be created by the remote user
- the machine is online in your Tailscale network
- SSH access is available from the GitHub Actions runner after it joins Tailscale

Deployment flow:

1. Push code to `main`
2. GitHub Actions runs CI
3. If CI succeeds, GitHub Actions joins your Tailscale network
4. The repository is synchronized to the deployment path
5. Docker Compose rebuilds and restarts the application

Tailscale requirements:

1. Create a reusable tag for CI runners, for example `tag:ci`
2. Create a Tailscale OAuth client with the writable `auth_keys` scope
3. Allow that OAuth client to issue nodes with the same tag used in `TAILSCALE_TAGS`
4. Store the OAuth client ID and secret in the GitHub repository secrets listed above

## Notes

- Frontend API requests use `/api/*`
- Vite proxies local frontend API calls to `http://127.0.0.1:8000`
- Docker deployments use Caddy as the external entrypoint so users can access the app through a single URL without exposing a frontend dev server
- Authentication UI currently stores a local token after successful login
- PostgreSQL credentials should not be committed to Git-tracked config beyond local development defaults
