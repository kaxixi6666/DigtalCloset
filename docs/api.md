# API Index

Base URL during development:

```text
http://127.0.0.1:8000
```

Frontend calls these through Vite proxy using `/api/...`.

## Bootstrap

### `GET /api/bootstrap`
Returns the initial app payload:
- closet items
- marketplace items
- outfits
- chat messages
- profile summary
- settings

Used by:
- `src/app/app-data.tsx`

## Closet Items

### `GET /api/items/{item_id}`
Returns one closet item.

### `POST /api/items`
Creates a new closet item.

Expected JSON body:
```json
{
  "name": "New Closet Item",
  "category": "Tops",
  "color": "Blue",
  "season": "Summer",
  "purchase_date": "2026-03-29",
  "price": 19.5,
  "currency": "USD",
  "image": "https://example.com/image.jpg"
}
```

### `DELETE /api/items/{item_id}`
Deletes an item and removes related marketplace/outfit links.

### `POST /api/items/{item_id}/wear`
Increments wear count for an item.

### `POST /api/items/{item_id}/sell`
Creates a marketplace listing from a closet item if one does not already exist.

## Marketplace

### `POST /api/marketplace/{listing_id}/favorite`
Toggles favorite state for a marketplace listing.

## Outfits

### `POST /api/outfits`
Creates a new outfit.

Expected JSON body:
```json
{
  "name": "New Outfit",
  "item_ids": ["1", "3", "5"]
}
```

## Chat

### `POST /api/chat/messages`
Creates and persists a chat message.

Expected JSON body:
```json
{
  "text": "Hello",
  "sender": "me"
}
```

## Settings

### `PUT /api/settings/language`
Updates persisted language preference.

Expected JSON body:
```json
{
  "language": "zh"
}
```

Supported values:
- `zh`
- `en`
- `ja`

## Auth

### `POST /api/auth/login`
Logs in a user by email/password.

Expected JSON body:
```json
{
  "email": "maya@example.com",
  "password": "password123"
}
```

### `POST /api/auth/register`
Registers a user.

Expected JSON body:
```json
{
  "username": "maya",
  "email": "maya@example.com",
  "password": "password123"
}
```

## Backend Source of Truth
- API implementation: `backend/main.py`
- Frontend client mapping: `src/app/api.ts`
- Frontend shared state integration: `src/app/app-data.tsx`

## Notes
- This API currently uses SQLite for persistence
- There is no token/session auth layer yet
- This is currently a local/dev-oriented application backend
