from __future__ import annotations

from app.db import execute, get_db


def init_db() -> None:
    """Apply schema changes only. Legacy rows without an owner remain unassigned."""
    with get_db() as connection:
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                phone TEXT,
                password TEXT NOT NULL,
                avatar_url TEXT
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS verification_codes (
                id SERIAL PRIMARY KEY,
                target TEXT NOT NULL,
                type TEXT NOT NULL,
                code TEXT NOT NULL,
                expires_at TIMESTAMP NOT NULL,
                used BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS auth_sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                expires_at TIMESTAMPTZ NOT NULL
            )
            """,
        )
        execute(connection, "CREATE INDEX IF NOT EXISTS auth_sessions_user_id_idx ON auth_sessions (user_id)")
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY,
                language TEXT NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS closet_items (
                id TEXT PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                brand TEXT,
                image TEXT NOT NULL,
                price DOUBLE PRECISION NOT NULL,
                currency TEXT NOT NULL,
                is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
                season TEXT NOT NULL,
                purchase_date TEXT NOT NULL,
                wear_count INTEGER NOT NULL DEFAULT 0,
                score INTEGER,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS marketplace_listings (
                id TEXT PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                item_id TEXT REFERENCES closet_items (id) ON DELETE SET NULL,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                brand TEXT,
                image TEXT NOT NULL,
                price DOUBLE PRECISION NOT NULL,
                currency TEXT NOT NULL,
                seller TEXT NOT NULL,
                condition_label TEXT NOT NULL,
                distance_label TEXT NOT NULL,
                season TEXT NOT NULL,
                is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
                is_nearby BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS marketplace_favorites (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                listing_id TEXT NOT NULL REFERENCES marketplace_listings (id) ON DELETE CASCADE,
                created_at TIMESTAMP NOT NULL,
                UNIQUE (user_id, listing_id)
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS outfits (
                id TEXT PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                created_date TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS outfit_items (
                id SERIAL PRIMARY KEY,
                outfit_id TEXT NOT NULL REFERENCES outfits (id) ON DELETE CASCADE,
                item_id TEXT NOT NULL REFERENCES closet_items (id) ON DELETE CASCADE
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS chat_messages (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                text TEXT NOT NULL,
                sender TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS marketplace_messages (
                id SERIAL PRIMARY KEY,
                listing_id TEXT NOT NULL REFERENCES marketplace_listings (id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                text TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )

        execute(connection, "ALTER TABLE closet_items ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE outfits ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE closet_items ADD COLUMN IF NOT EXISTS score INTEGER")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS gender TEXT")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS birthday TEXT")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS membership_type TEXT DEFAULT 'free'")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS membership_started_at TIMESTAMP")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS membership_expires_at TIMESTAMP")
        execute(
            connection,
            "CREATE UNIQUE INDEX IF NOT EXISTS users_phone_unique_idx ON users (phone) WHERE phone IS NOT NULL",
        )

        # Cover the user-scoped bootstrap reads and ordered outfit members.
        for statement in (
            "CREATE INDEX IF NOT EXISTS closet_items_user_created_idx ON closet_items (user_id, created_at DESC)",
            "CREATE INDEX IF NOT EXISTS closet_items_user_page_idx ON closet_items (user_id, created_at DESC, id DESC)",
            "CREATE INDEX IF NOT EXISTS outfits_user_created_idx ON outfits (user_id, created_at DESC)",
            "CREATE INDEX IF NOT EXISTS outfit_items_outfit_id_idx ON outfit_items (outfit_id, id)",
            "CREATE INDEX IF NOT EXISTS chat_messages_user_id_idx ON chat_messages (user_id, id)",
            "CREATE INDEX IF NOT EXISTS marketplace_listings_created_idx ON marketplace_listings (created_at DESC)",
            "CREATE INDEX IF NOT EXISTS marketplace_listings_user_idx ON marketplace_listings (user_id)",
            "CREATE INDEX IF NOT EXISTS marketplace_listings_page_idx ON marketplace_listings (created_at DESC, id DESC)",
        ):
            execute(connection, statement)
