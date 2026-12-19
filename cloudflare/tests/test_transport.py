"""Transport checks run before any asset, authentication or database work."""
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from test_storage_accounting import fastapi, load_worker


@unittest.skipUnless(fastapi, "Run with uv run")
class TransportTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.module = load_worker()
        self.module.JSResponse = Mock()
        self.module.asgi.fetch = AsyncMock()
        self.worker = self.module.Default()
        self.worker.ctx = None
        self.assets = AsyncMock()
        self.worker.env = SimpleNamespace(ASSETS=self.assets)

    async def fetch(self, url, method="GET", **headers):
        return await self.worker.fetch(SimpleNamespace(
            url=url, method=method, headers=headers, js_object=object()))

    async def test_redirect_preserves_path_and_query(self):
        for method in ("GET", "HEAD"):
            await self.fetch("http://closet.test/closet/?q=a%20b", method,
                             **{"x-forwarded-proto": "https"})
            self.module.JSResponse.redirect.assert_called_with("https://closet.test/closet/?q=a%20b", 308)
        self.assets.fetch.assert_not_awaited()
        self.module.asgi.fetch.assert_not_awaited()

    async def test_plaintext_rejected_before_dispatch(self):
        for path, method, headers in [
            ("/api/data/summary", "GET", {}), ("/api/auth/login", "POST", {}),
            ("/login", "POST", {}), ("/", "GET", {"authorization": "synthetic"}),
            ("/", "GET", {"cookie": "test=1"}),
        ]:
            await self.fetch("http://closet.test" + path, method, **headers)
            self.module.JSResponse.new.assert_called_with(None, status=403, headers={"Cache-Control": "no-store"})
        self.module.JSResponse.redirect.assert_not_called()
        self.assets.fetch.assert_not_awaited()
        self.module.asgi.fetch.assert_not_awaited()

    async def test_hsts_on_static_and_api_responses(self):
        for path in ("/closet/", "/assets/main.js", "/api/data/summary"):
            response = await self.fetch("https://closet.test" + path)
            original = (self.module.asgi.fetch.return_value if path.startswith("/api/")
                        else self.assets.fetch.return_value.js_object)
            self.module.JSResponse.new.assert_called_with(original.body, original)
            response.headers.set.assert_called_with("Strict-Transport-Security", "max-age=31536000")
        self.assertEqual(self.assets.fetch.await_count, 2)
        self.module.asgi.fetch.assert_awaited_once()
