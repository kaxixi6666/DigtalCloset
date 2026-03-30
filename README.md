# digitalcloset

Closet+ is a mobile-first digital wardrobe and second-hand clothing marketplace.

This repository is organized into separate frontend, backend, and documentation areas.

## Structure

```text
digitalcloset/
├── frontend/
├── backend/
├── docs/
├── .gitignore
└── README.md
```

## Frontend

- Location: `frontend/`
- Stack: React + Vite + TypeScript
- Main app source: `frontend/src/`

Run:

```bash
cd frontend
npm install
npm run dev
```

## Backend

- Location: `backend/`
- Stack: FastAPI + SQLite
- Entry point: `backend/main.py`

Run:

```bash
source ~/miniconda3/etc/profile.d/conda.sh
conda activate digitalcloset
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

## Docs

The `docs/` folder is the external memory and project index for:
- architecture
- code map
- API surface
- database notes
- task memory

## Notes

- Frontend API requests use `/api/*`
- Vite proxies those requests to `http://127.0.0.1:8000`
- Runtime database file is `backend/closet_plus.db`
- The database file should not be committed

## Docker

This project can be containerized with Docker Compose.

Build and run:

```bash
docker compose up --build
```

Access:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8000`

Persistence:

- SQLite data is stored in the named Docker volume `closetplus_data`

Stop:

```bash
docker compose down
```
