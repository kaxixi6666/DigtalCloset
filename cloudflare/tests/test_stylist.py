"""No network. Exercise the actual session lookup, SQL and model boundary."""
import asyncio
import hashlib
import json
import unittest
from unittest.mock import AsyncMock

from scripts.staging_config import free_workers
from test_storage_accounting import FakeD1, Row, fastapi, load_worker


class PlanTests(unittest.TestCase):
    def test_unknown_paid_incomplete_or_failed_checks_disable_ai(self):
        result = {"success": True, "result": [{"rate_plan": {"id": "r2_paid"}}]}
        self.assertTrue(free_workers(result))
        for response in ({}, result | {"success": False}, result | {"result_info": {"total_pages": 2}},
                         result | {"result": [{"rate_plan": {"id": "workers_paid"}}]},
                         result | {"result": [{}]}):
            self.assertFalse(free_workers(response))


@unittest.skipUnless(fastapi, "Run with uv run")
class StylistTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.w = load_worker()
        self.db = FakeD1()
        self.sql = self.db.db
        self.addCleanup(self.sql.close)
        for uid in (1, 2):
            self.sql.execute("INSERT INTO users(id,username,email,password) VALUES(?,?,?,?)",
                             (uid, "PrivateName", f"{uid}@example.invalid", "x"))
            self.sql.execute("INSERT INTO auth_sessions VALUES(?,?,'2999-01-01')",
                             (hashlib.sha256(str(uid).encode()).hexdigest(), uid))
            self.sql.execute("""INSERT INTO closet_items
                (id,user_id,name,category,color,price,currency,season,wear_count,purchase_date,created_at)
                VALUES(?,?,'PrivateItem','Tops',?,10,'JPY','Spring',1,'2026-01-01','2026-01-01')""",
                             (str(uid), uid, "Blue" if uid == 1 else "Red"))
        self.ai = AsyncMock(return_value={"response": '{"answer":"Try blue","picks":[0,0,1,-1,true,"2"]}'})
        self.env = Row(DB=self.db, AI=Row(run=self.ai), STYLIST_PLAN="workers-free")
        self.req = Row(scope={"env": self.env})
        self.payload = self.w.StylistRequest(text="What to wear?", language="en")

    async def ask(self, uid=1):
        return await self.w.ask_stylist(self.payload, self.req, f"Bearer {uid}")

    async def denied(self, status, uid=1):
        with self.assertRaises(fastapi.HTTPException) as exc:
            await self.ask(uid)
        self.assertEqual(exc.exception.status_code, status)

    async def test_no_inference_without_session_free_plan_or_safe_input(self):
        await self.denied(401, 3)
        self.env.STYLIST_PLAN = "paid"
        await self.denied(503)
        self.env.STYLIST_PLAN = "workers-free"
        for value in ("a@example.invalid", "090-0000-0000", "a" * 301, "  "):
            self.payload.text = value
            await self.denied(400)
        self.ai.assert_not_awaited()
        self.assertEqual(self.sql.execute("SELECT count(*) FROM stylist_usage").fetchone()[0], 0)

    async def test_owned_picks_and_minimized_prompt(self):
        self.ai.return_value = {"choices": [{"message": {"content": self.ai.return_value["response"]}}]}
        pair = (await self.ask())["messages"]
        self.assertEqual([p["id"] for p in pair[1]["picks"]], ["1"])
        prompt = json.dumps(self.ai.await_args.args[1])
        self.assertIn("Blue", prompt)
        for value in ("Private", "Red", "@example", "JPY"):
            self.assertNotIn(value, prompt)
        self.assertEqual(await self.w.messages(self.req, "Bearer 1"), pair)
        self.assertEqual(await self.w.messages(self.req, "Bearer 2"), [])
        self.sql.execute("DELETE FROM closet_items WHERE id='1'")
        self.assertNotIn("picks", (await self.w.messages(self.req, "Bearer 1"))[1])

    async def test_concurrent_personal_and_global_limits(self):
        results = await asyncio.gather(*(self.ask() for _ in range(12)), return_exceptions=True)
        self.assertEqual(sum(isinstance(x, dict) for x in results), 10)
        self.assertEqual([x.status_code for x in results if isinstance(x, Exception)], [429, 429])
        self.sql.executemany("INSERT INTO stylist_usage VALUES(date('now'),?,NULL)", [(n,) for n in range(11,61)])
        await self.denied(429, 2)
        self.assertEqual(self.ai.await_count, 10)
        self.sql.execute("UPDATE stylist_usage SET day='2020-01-01'")
        await self.ask()

    async def test_no_retry_no_refund_no_partial_chat(self):
        self.ai.return_value = {"response": "not JSON"}
        await self.denied(503)
        self.ai.side_effect = RuntimeError()
        await self.denied(503)
        self.assertEqual(self.ai.await_count, 2)
        self.assertEqual(self.sql.execute("SELECT count(*) FROM stylist_usage").fetchone()[0], 2)
        self.assertEqual(await self.w.messages(self.req, "Bearer 1"), [])
