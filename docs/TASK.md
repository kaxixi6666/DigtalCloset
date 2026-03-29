# Active Task Memory

## What Was Done

### Product direction
- Chose `src/` as the main path
- Dropped the Compose-only direction as the primary implementation route
- Kept the product as a mobile-first React web app with backend integration

### Frontend work completed
- Reworked main screens into mobile-first app-like layouts
- Added multilingual support:
  - Simplified Chinese
  - English
  - Japanese
- Added Settings language switching with:
  - current language display
  - modal selection
  - confirm/cancel flow
  - local persistence
- Added image upload controls in Add Item:
  - take photo
  - choose from library
- Added more color options and an `Other` option
- Added login/register/settings/chat screens

### Backend work completed
- Added Python FastAPI backend
- Added SQLite persistence
- Added seeded initial data
- Added endpoints for:
  - bootstrap
  - item CRUD-related flows
  - wear count updates
  - selling items to marketplace
  - outfit creation
  - marketplace favorite toggling
  - chat messages
  - settings language update
  - auth login/register

### Data migration work completed
- Removed frontend mock-data dependency from active screens
- Replaced mock usage with API + shared app data context
- Deleted `src/app/data/mockData.ts`

## Current State
- Frontend build passes
- Python backend file compiles
- Local API on `127.0.0.1:8000` responds and persists changes
- The app is now structured for real frontend-backend-database interaction

## Things To Keep In Mind
- The backend port `8000` may already be occupied by a local process
- If frontend appears stale, check whether the correct backend instance is running
- Database writes should be verified through API behavior, not only by checking a file path
- Do not commit `backend/closet_plus.db`

## Recommended Next Steps
- Add user-facing success/error feedback for mutations
  - add item
  - delete item
  - mark as worn
  - sell item
  - login/register
  - language update
- Add better validation:
  - add item form
  - login/register forms
- Add loading/error states on API bootstrap and per-screen fetches
- Add backend endpoint docs and possibly split `backend/main.py` into smaller modules
- Add auth/session model if real user separation is needed

## Notable Decisions
- Main UI implementation remains in React, not Compose
- SQLite is acceptable for now because this repo is still local/dev-oriented
- i18n is app-wide and stored locally on the frontend, with backend settings sync added
