# Active Task Memory

## Current Refactor
The repository is being reorganized into a clean three-area structure:

- `frontend/`
- `backend/`
- `docs/`

This is a structural refactor, not a product-direction change.

## Work Already Completed

### Product
- main UI path kept in React, not Compose
- multilingual support added
- API-backed frontend state introduced
- Python backend introduced
- SQLite persistence introduced

### Frontend
- screens updated to use real API flows
- mock data removed from active path
- app data context added
- i18n added and settings language flow implemented

### Backend
- FastAPI app created
- bootstrap endpoint created
- item, outfit, marketplace, chat, settings, auth flows added

## Current Repository Goal
Align the physical directory structure with the intended long-term project layout so future work is easier to navigate.

## Immediate Next Checks
- verify frontend still builds from `frontend/`
- verify docs paths match the new layout
- verify backend commands in docs are still correct

## Ongoing Risks
- stale references to old root-level `src/` paths in docs or scripts
- local artifacts like `dist/`, `node_modules/`, `.vite/`, and `backend/closet_plus.db` can distract from the intended structure
