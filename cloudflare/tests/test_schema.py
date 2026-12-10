from __future__ import annotations

import sqlite3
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


if __name__ == "__main__":
    unittest.main()
