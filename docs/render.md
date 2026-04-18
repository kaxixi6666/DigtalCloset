# Render Deployment Notes

## Deploy Backend to Render

This repository already contains a Render blueprint:

- `render.yaml`

The backend service to deploy is:

- `backend/`

The API entry module is:

- `backend/main.py`

Render should run the backend with:

```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

## What Render Creates

The blueprint defines:

- one PostgreSQL database: `digital-closet-db`
- one web service: `digital-closet-api`

## Required Environment Variables

### `DATABASE_URL`

Provided automatically from the Render PostgreSQL instance by `render.yaml`.

### `CORS_ALLOW_ORIGINS`

Set this in the Render web service dashboard to your Netlify frontend URL.

Example:

```text
https://your-site-name.netlify.app
```

If you use a custom frontend domain, include that instead.

For multiple frontend origins, use a comma-separated list:

```text
https://your-site-name.netlify.app,https://app.yourdomain.com
```

## Netlify Frontend Configuration

In Netlify, set:

```text
VITE_API_BASE_URL=https://your-render-service.onrender.com
```

Use the actual Render backend URL after the service is live.

## Deployment Flow

1. Push this repository to GitHub.
2. In Render, create a new Blueprint instance from the repository, or create the database and web service manually using the same settings as `render.yaml`.
3. After the web service is created, set `CORS_ALLOW_ORIGINS` to the Netlify site URL.
4. In Netlify, set `VITE_API_BASE_URL` to the Render backend URL.
5. Trigger a new Netlify deploy so the frontend points at Render.

## Notes

- The backend initializes tables automatically on startup.
- The backend seeds starter data when the database is empty.
- The health check endpoint is `/healthz`.
