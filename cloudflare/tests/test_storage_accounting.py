"""Force request interleaving to check storage accounting. Needs FastAPI (`uv run`)."""
from __future__ import annotations

import asyncio
import base64
import hashlib
import secrets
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
    def __getitem__(self, key):
        return getattr(self, key)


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
        for migration in sorted((ROOT / "migrations").glob("*.sql")):
            self.db.executescript(migration.read_text())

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
    js.Response = None
    workers = types.ModuleType("workers")
    workers.WorkerEntrypoint = object
    workers.asgi = types.SimpleNamespace()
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

    async def usage(self):
        return await self.worker.storage_me(self.request, self.auth)

    async def assert_counters_match_bucket(self):
        used = (await self.usage())["usedBytes"]  # also runs the sweep
        self.assertEqual(used, sum(map(len, self.bucket.objects.values())))
        self.assertEqual(self.pending(), 0)

    def pending(self):
        return self.db.db.execute("SELECT COUNT(*) FROM pending_images").fetchone()[0]

    def expire_pending(self):
        self.db.db.execute("UPDATE pending_images SET created_at = '2000-01-01T00:00:00+00:00'")

    async def test_foreign_delete_preserves_owner_record_object_and_quota(self):
        item = await self.create(1)
        objects = self.bucket.objects.copy()
        token = secrets.token_urlsafe()
        self.db.db.execute("INSERT INTO users (id,username,email,password) VALUES (2,'B','b@example.invalid','x')")
        self.db.db.execute("INSERT INTO auth_sessions VALUES (?,2,'2999-01-01T00:00:00+00:00')",
                           (hashlib.sha256(token.encode()).hexdigest(),))
        await self.worker.delete_item(item["id"], self.request, "Bearer " + token)
        self.assertEqual(self.db.db.execute("SELECT user_id FROM closet_items WHERE id=?", (item["id"],)).fetchone()[0], 1)
        self.assertEqual(self.bucket.objects, objects)
        await self.assert_counters_match_bucket()
        await self.worker.delete_item(item["id"], self.request, self.auth)
        self.assertFalse(self.bucket.objects)
        await self.assert_counters_match_bucket()

    async def test_expired_session_cannot_delete_images(self):
        item = await self.create(1)
        self.db.db.execute("UPDATE auth_sessions SET expires_at='2000-01-01T00:00:00+00:00'")
        with self.assertRaises(fastapi.HTTPException) as error:
            await self.worker.delete_item(item["id"], self.request, self.auth)
        self.assertEqual(error.exception.status_code, 401)
        self.assertTrue(self.bucket.objects)
        self.assertEqual(self.db.db.execute("SELECT count(*) FROM closet_items").fetchone()[0], 1)

    async def test_dead_request_is_swept_and_refunded(self):
        class Killed(BaseException):  # like a terminated isolate: no except block runs
            pass

        original = self.bucket.put

        async def put_then_die(key, data, options=None):
            await original(key, data, options)
            raise Killed

        self.bucket.put = put_then_die
        with self.assertRaises(Killed):
            await self.create(1)
        self.bucket.put = original
        held = await self.usage()  # still fresh, so it stays reserved
        self.assertGreater(held["usedBytes"], 0)
        self.assertEqual((held["uploadsLastDay"], len(self.bucket.objects)), (1, 1))
        self.expire_pending()
        freed = await self.usage()
        self.assertEqual((freed["usedBytes"], freed["uploadsLastDay"]), (0, 0))
        self.assertEqual(self.bucket.objects, {})

    async def test_failed_removal_is_retried_later(self):
        item = await self.create(1)
        original = self.bucket.delete

        async def broken(key):
            raise RuntimeError("R2 unavailable")

        self.bucket.delete = broken
        await self.worker.delete_item(item["id"], self.request, self.auth)
        self.assertGreater((await self.usage())["usedBytes"], 0)
        self.bucket.delete = original
        self.expire_pending()
        await self.assert_counters_match_bucket()
        self.assertEqual(self.bucket.objects, {})
        self.assertEqual((await self.usage())["uploadsLastDay"], 1)  # a real upload is not refunded

    async def test_quota_errors_leave_nothing_behind(self):
        await self.create(1)
        size = (await self.usage())["usedBytes"]
        for name, value, status in (("MAX_USER_IMAGE_BYTES", size, 413), ("MAX_GLOBAL_IMAGE_BYTES", size, 413),
                                    ("MAX_UPLOADS_PER_DAY", 1, 429)):
            previous = getattr(self.worker, name)
            setattr(self.worker, name, value)
            with self.assertRaises(Exception) as caught:
                await self.create(2)
            setattr(self.worker, name, previous)
            self.assertEqual(caught.exception.status_code, status)
            await self.assert_counters_match_bucket()
            self.assertEqual((await self.usage())["uploadsLastDay"], 1)

    async def test_concurrent_deletes_release_once(self):
        doomed = await self.create(1)
        await self.create(2)
        await asyncio.gather(*(self.worker.delete_item(doomed["id"], self.request, self.auth) for _ in range(5)))
        await self.assert_counters_match_bucket()

    async def test_concurrent_image_replacements_leave_no_orphans(self):
        item = await self.create(1)
        results = await asyncio.gather(*(
            self.worker.update_item(item["id"], self.payload(self.worker.ItemUpdate, shade), self.request, self.auth)
            for shade in range(2, 6)), return_exceptions=True)
        for result in results:
            if isinstance(result, Exception):
                self.assertEqual(getattr(result, "status_code", None), 409, repr(result))
        self.assertEqual(len(self.bucket.objects), 1)
        await self.assert_counters_match_bucket()

    async def test_concurrent_avatar_replacements_leave_no_orphans(self):
        await asyncio.gather(*(
            self.worker.update_avatar(self.worker.AvatarUpdate(avatarUrl=png(shade)), self.request, self.auth)
            for shade in range(2, 6)), return_exceptions=True)
        self.assertEqual(len(self.bucket.objects), 1)
        await self.assert_counters_match_bucket()


if __name__ == "__main__":
    unittest.main()
