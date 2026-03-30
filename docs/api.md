# API Index

Base URL during development:

```text
http://127.0.0.1:8000
```

Frontend calls these through the Vite proxy from `frontend/`.

## Bootstrap

### `GET /api/bootstrap`
Returns:
- closet items
- marketplace items
- outfits
- messages
- profile
- settings

Frontend consumer:
- `frontend/src/app/app-data.tsx`

## Closet Items

### `GET /api/items/{item_id}`
Fetch a single closet item.

### `POST /api/items`
Create a new closet item.

### `DELETE /api/items/{item_id}`
Delete an item and remove dependent links.

### `POST /api/items/{item_id}/wear`
Increment wear count.

### `POST /api/items/{item_id}/sell`
Create a marketplace listing from a closet item.

## Marketplace

### `POST /api/marketplace/{listing_id}/favorite`
Toggle favorite state for a marketplace listing.

## Outfits

### `POST /api/outfits`
Create an outfit from selected item IDs.

## Chat

### `POST /api/chat/messages`
Persist a chat message.

## Settings

### `PUT /api/settings/language`
Persist selected language.

Supported values:
- `zh`
- `en`
- `ja`

## Auth

### `POST /api/auth/login`
Login with email and password.

### `POST /api/auth/register`
Register a user.

## Source of Truth
- Backend implementation: `backend/main.py`
- Frontend API client: `frontend/src/app/api.ts`
- Frontend shared integration: `frontend/src/app/app-data.tsx`
