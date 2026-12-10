from __future__ import annotations

from datetime import datetime

from app.db import execute, get_db, scalar


def init_db() -> None:
    """Create missing tables, apply additive schema changes, and seed the demo dataset."""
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

        if scalar(connection, "SELECT COUNT(*) FROM users") == 0:
            execute(
                connection,
                "INSERT INTO users (username, email, password) VALUES (%s, %s, %s)",
                ("Maya Chen", "maya@example.com", "password123"),
            )

        first_user_id = scalar(connection, "SELECT id FROM users ORDER BY id LIMIT 1")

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

        if scalar(connection, "SELECT COUNT(*) FROM settings") == 0:
            execute(
                connection,
                "INSERT INTO settings (id, language) VALUES (1, %s)",
                ("en",),
            )

        if first_user_id is not None:
            execute(connection, "UPDATE settings SET id = %s WHERE id = 1 AND NOT EXISTS (SELECT 1 FROM settings WHERE id = %s)", (first_user_id, first_user_id))
            execute(connection, "UPDATE closet_items SET user_id = %s WHERE user_id IS NULL", (first_user_id,))
            execute(connection, "UPDATE marketplace_listings SET user_id = %s WHERE user_id IS NULL", (first_user_id,))
            execute(connection, "UPDATE outfits SET user_id = %s WHERE user_id IS NULL", (first_user_id,))
            execute(connection, "UPDATE chat_messages SET user_id = %s WHERE user_id IS NULL", (first_user_id,))

        execute(connection, "DELETE FROM marketplace_listings WHERE id IN ('m1', 'm2', 'm3')")

        if scalar(connection, "SELECT COUNT(*) FROM closet_items") == 0:
            seed_items = [
                (
                    "1",
                    "Classic White T-Shirt",
                    "Tops",
                    "White",
                    "Uniqlo",
                    "https://images.unsplash.com/photo-1643881080033-e67069c5e4df?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    12.0,
                    "USD",
                    True,
                    "All Season",
                    "2026-03-12",
                    14,
                ),
                (
                    "2",
                    "Cozy Beige Sweater",
                    "Tops",
                    "Beige",
                    "H&M",
                    "https://images.unsplash.com/photo-1773747310819-ae0ca63f5385?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    28.0,
                    "USD",
                    False,
                    "Winter",
                    "2025-12-08",
                    8,
                ),
                (
                    "3",
                    "Slim Fit Denim Jeans",
                    "Bottoms",
                    "Blue",
                    "Levi's",
                    "https://images.unsplash.com/photo-1639602182178-2dc689354103?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    40.0,
                    "USD",
                    True,
                    "All Season",
                    "2025-11-21",
                    23,
                ),
                (
                    "4",
                    "Elegant Black Dress",
                    "Dresses",
                    "Black",
                    "Zara",
                    "https://images.unsplash.com/photo-1743079701830-c4a45ddc11a1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    45.0,
                    "USD",
                    False,
                    "All Season",
                    "2026-01-15",
                    6,
                ),
                (
                    "5",
                    "White Sneakers",
                    "Shoes",
                    "White",
                    "Nike",
                    "https://images.unsplash.com/photo-1651371409956-20e79c06a8bb?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    55.0,
                    "USD",
                    True,
                    "All Season",
                    "2026-02-05",
                    18,
                ),
                (
                    "6",
                    "Summer Floral Dress",
                    "Dresses",
                    "Multi",
                    "Mango",
                    "https://images.unsplash.com/photo-1754316715606-e50b4d0c2598?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    38.0,
                    "USD",
                    False,
                    "Summer",
                    "2025-07-11",
                    9,
                ),
                (
                    "7",
                    "Leather Jacket",
                    "Outerwear",
                    "Brown",
                    "AllSaints",
                    "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    88.0,
                    "USD",
                    True,
                    "Winter",
                    "2025-10-19",
                    12,
                ),
            ]
            for seed in seed_items:
                execute(
                    connection,
                    """
                    INSERT INTO closet_items (
                        id, user_id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (seed[0], first_user_id, *seed[1:], datetime.utcnow()),
                )

        if scalar(connection, "SELECT COUNT(*) FROM outfits") == 0:
            outfits = [
                ("o1", "Weekend Coffee", "2026-03-15"),
                ("o2", "Office Ready", "2026-03-20"),
            ]
            for outfit_id, name, created_date in outfits:
                execute(
                    connection,
                    "INSERT INTO outfits (id, user_id, name, created_date, created_at) VALUES (%s, %s, %s, %s, %s)",
                    (outfit_id, first_user_id, name, created_date, datetime.utcnow()),
                )
            for outfit_id, item_id in [
                ("o1", "1"),
                ("o1", "3"),
                ("o1", "5"),
                ("o2", "2"),
                ("o2", "3"),
                ("o2", "5"),
            ]:
                execute(
                    connection,
                    "INSERT INTO outfit_items (outfit_id, item_id) VALUES (%s, %s)",
                    (outfit_id, item_id),
                )

        if scalar(connection, "SELECT COUNT(*) FROM chat_messages") == 0:
            for text, sender in [
                ("Hi, is the cardigan still available?", "me"),
                ("Yes, it is. I can ship tomorrow.", "them"),
                ("Great. Can you share the measurements?", "me"),
                ("Sure, I'll send them in a minute.", "them"),
            ]:
                execute(
                    connection,
                    "INSERT INTO chat_messages (user_id, text, sender, created_at) VALUES (%s, %s, %s, %s)",
                    (first_user_id, text, sender, datetime.utcnow()),
                )
