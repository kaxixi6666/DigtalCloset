# Backend Notes

## Location
- `backend/`

## Current Entry
- `backend/main.py`

## Backend Responsibilities
- expose REST API
- initialize PostgreSQL schema
- seed starter data
- persist business interactions

## Current App Areas
- bootstrap payload
- closet item CRUD-related actions
- marketplace listing actions
- outfit creation
- chat persistence
- settings persistence
- auth endpoints

## Planned Internal Structure
The repository now includes:

- `backend/app/`

This folder is currently a placeholder for future modularization.

Suggested future split:
- `backend/app/models/`
- `backend/app/routes/`
- `backend/app/services/`
- `backend/app/db/`

## Run
```bash
docker compose up db -d
source ~/miniconda3/etc/profile.d/conda.sh
conda activate digitalcloset
pip install -r backend/requirements.txt
export DATABASE_URL=postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```
