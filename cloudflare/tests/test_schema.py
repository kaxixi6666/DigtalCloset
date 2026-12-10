from __future__ import annotations

import sqlite3
import secrets
import unittest
from pathlib import Path


SCHEMA = Path(__file__).resolve().parents[1] / "migrations" / "0001_initial.sql"


class SchemaTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.executescript(SCHEMA.read_text())

    def tearDown(self):
        self.db.close()

    def test_foreign_keys_and_integrity(self):
        self.assertEqual(self.db.execute("PRAGMA foreign_keys").fetchone()[0], 1)
        self.assertEqual(self.db.execute("PRAGMA integrity_check").fetchone()[0], "ok")
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO closet_items(id,user_id,name,category,color,price,currency,season,purchase_date,created_at) "
                "VALUES ('item',999,'Coat','Outerwear','Blue',1,'JPY','Winter','2026-01-01','2026-01-01')"
            )

    def test_owner_scoped_page_index_exists(self):
        indexes = {row[1] for row in self.db.execute("PRAGMA index_list('closet_items')")}
        self.assertIn("closet_items_user_page_idx", indexes)

    def test_storage_reservation_cannot_exceed_limit(self):
        limit = 100 * 1024 * 1024
        self.db.execute(
            "INSERT INTO users (id, username, email, password, storage_bytes) VALUES (1, 'Test', 'test@example.invalid', ?, ?)",
            (secrets.token_urlsafe(18), limit - 1),
        )
        row = self.db.execute(
            "UPDATE users SET storage_bytes = storage_bytes + ? WHERE id = 1 AND storage_bytes + ? <= ? RETURNING storage_bytes",
            (2, 2, limit),
        ).fetchone()
        self.assertIsNone(row)
        self.assertEqual(self.db.execute("SELECT storage_bytes FROM users WHERE id = 1").fetchone()[0], limit - 1)

    def test_global_reservation_cannot_exceed_limit(self):
        limit = 8 * 1024 * 1024 * 1024
        self.db.execute("UPDATE storage_global SET bytes_used = ? WHERE id = 1", (limit - 1,))
        reserve = ("UPDATE storage_global SET bytes_used = bytes_used + ? WHERE id = 1 "
                   "AND bytes_used + ? <= ? RETURNING bytes_used")
        self.assertIsNone(self.db.execute(reserve, (2, 2, limit)).fetchone())
        self.assertEqual(self.db.execute(reserve, (1, 1, limit)).fetchone()[0], limit)


if __name__ == "__main__":
    unittest.main()
