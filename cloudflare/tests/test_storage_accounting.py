"""Force request interleaving to check storage accounting. Needs FastAPI (`uv run`)."""
from __future__ import annotations

import asyncio
import base64
import hashlib
import sqlite3
import sys
import types
import unittest
from pathlib import Path

try:
    import fastapi  # noqa: F401
except ImportError:
    fastapi = None

ROOT = Path(__file__).resolve().parents[1]


class Row(types.SimpleNamespace):
    pass


class Statement:
    def __init__(self, db, sql, args=()):
        self.db, self.sql, self.args = db, sql, args

    def bind(self, *args):
        return Statement(self.db, self.sql, args)

    def execute(self):
        return [Row(**dict(row)) for row in self.db.execute(self.sql, self.args).fetchall()]

    async def first(self):
        await asyncio.sleep(0)  # let another request run, as a real D1 round trip does
        rows = self.execute()
        return rows[0] if rows else None

    async def all(self):
        await asyncio.sleep(0)
        return Row(results=self.execute())

    run = all


class FakeD1:
    def __init__(self):
        self.db = sqlite3.connect(":memory:", isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.executescript((ROOT / "migrations" / "0001_initial.sql").read_text())

    def prepare(self, sql):
        return Statement(self.db, sql)

    async def batch(self, statements):
        await asyncio.sleep(0)
        return [Row(results=statement.execute()) for statement in statements]


class FakeBucket:
    def __init__(self):
        self.objects = {}

    async def put(self, key, data, options=None):
        await asyncio.sleep(0)
        self.objects[key] = bytes(data)

    async def delete(self, key):
        await asyncio.sleep(0)
        self.objects.pop(key, None)


def load_worker():
    js = types.ModuleType("js")
    js.Uint8Array = types.SimpleNamespace(new=bytes)
    workers = types.ModuleType("workers")
    workers.asgi = types.SimpleNamespace(entrypoint=lambda app: None)
    security = types.ModuleType("security")
    security.js_object = lambda value: value
    security.hash_password = security.verify_password = None
    stubs = {"js": js, "workers": workers, "security": security}
    saved = {name: sys.modules.get(name) for name in stubs}
    sys.modules.update(stubs)
    try:
        module = types.ModuleType("worker_under_test")
        sys.modules[module.__name__] = module
        source = (ROOT / "src" / "main.py").read_text()
        exec(compile(source, "main.py", "exec"), module.__dict__)
        return module
    finally:
        for name, previous in saved.items():
            if previous is None:
                del sys.modules[name]
            else:
                sys.modules[name] = previous


def png(shade: int) -> str:
    data = (b"\x89PNG\r\n\x1a\n" + b"\0\0\0\rIHDR" + (1).to_bytes(4, "big") * 2
            + bytes([shade]) * 9 + b"IEND\xaeB`\x82")
    return "data:image/png;base64," + base64.b64encode(data).decode()


@unittest.skipUnless(fastapi, "FastAPI is not installed; run with `uv run`")
class StorageAccountingTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.worker = load_worker()
        self.db, self.bucket = FakeD1(), FakeBucket()
        self.addCleanup(self.db.db.close)
        self.request = Row(scope={"env": Row(DB=self.db, IMAGES=self.bucket)})
        self.auth = "Bearer synthetic-token"
        self.db.db.execute("INSERT INTO users (id,username,email,password) VALUES (1,'T','t@example.invalid','x')")
        self.db.db.execute("INSERT INTO auth_sessions VALUES (?,1,'2999-01-01T00:00:00+00:00')",
                           (hashlib.sha256(b"synthetic-token").hexdigest(),))

    def payload(self, kind, shade):
        return kind(name="Coat", category="Outerwear", color="Blue", season="Winter",
                    purchase_date="2026-01-01", price=1, currency="JPY", image=png(shade))

    async def create(self, shade):
        return await self.worker.create_item(self.payload(self.worker.ItemCreate, shade), self.request, self.auth)

    def assert_counters_match_bucket(self):
        stored = sum(map(len, self.bucket.objects.values()))
        user = self.db.db.execute("SELECT storage_bytes FROM users").fetchone()[0]
        total = self.db.db.execute("SELECT bytes_used FROM storage_global").fetchone()[0]
        self.assertEqual((user, total), (stored, stored))

    async def test_concurrent_deletes_release_once(self):
        doomed = await self.create(1)
        await self.create(2)
        await asyncio.gather(*(self.worker.delete_item(doomed["id"], self.request, self.auth) for _ in range(5)))
        self.assert_counters_match_bucket()

    async def test_concurrent_image_replacements_leave_no_orphans(self):
        item = await self.create(1)
        results = await asyncio.gather(*(
            self.worker.update_item(item["id"], self.payload(self.worker.ItemUpdate, shade), self.request, self.auth)
            for shade in range(2, 6)), return_exceptions=True)
        for result in results:
            if isinstance(result, Exception):
                self.assertEqual(getattr(result, "status_code", None), 409, repr(result))
        self.assertEqual(len(self.bucket.objects), 1)
        self.assert_counters_match_bucket()

    async def test_concurrent_avatar_replacements_leave_no_orphans(self):
        await asyncio.gather(*(
            self.worker.update_avatar(self.worker.AvatarUpdate(avatarUrl=png(shade)), self.request, self.auth)
            for shade in range(2, 6)), return_exceptions=True)
        self.assertEqual(len(self.bucket.objects), 1)
        self.assert_counters_match_bucket()


if __name__ == "__main__":
    unittest.main()
