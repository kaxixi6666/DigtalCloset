# Render Deployment Notes

> Legacy rollback only. The current [Cloudflare staging workflow](cloudflare-migration.md) uses Python Workers, D1 and private R2. For local development, follow the [Worker setup](backend.md#本地-worker).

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

### SMTP mail delivery

To send registration and login verification codes to a real mailbox, add these environment variables in the Render web service:

```text
SMTP_HOST=
SMTP_PORT=
SMTP_USERNAME=
SMTP_PASSWORD=
SMTP_FROM_EMAIL=
SMTP_FROM_NAME=DigitalCloset
SMTP_STARTTLS=true
```

Notes:

- If these are not configured, the backend falls back to logging the verification code in Render logs instead of sending email.
- If SMTP is configured but delivery fails, the API now returns an error instead of pretending the email was sent.
- Typical SMTP settings:
  - Gmail app password: host `smtp.gmail.com`, port `587`, `SMTP_STARTTLS=true`
  - Resend SMTP: host `smtp.resend.com`, port `587`, `SMTP_STARTTLS=true`
  - SendGrid SMTP: host `smtp.sendgrid.net`, port `587`, `SMTP_STARTTLS=true`

### Fixed verification code for testing

To use the same test code for email and phone registration/login on every device, set this backend environment variable:

```text
AUTH_MOCK_VERIFICATION_CODE=123456
```

This explicitly enables mock delivery even when SMTP settings exist. No email or SMS is sent. The response identifies mock delivery and includes the configured code; the frontend displays and fills it in. Click **Send Code** for the selected account first, then submit registration or login. Codes still expire after five minutes and are consumed on use; existing account checks and password login remain in place.

The value must be exactly six ASCII digits. This mode lets users verify email addresses and phone numbers without controlling them, so use it only for testing. Remove the variable to restore the original delivery behavior. Restore `SMTP_HOST` if it was temporarily renamed to `SMTP_HOST_DISABLED_FOR_MOCK`.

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
