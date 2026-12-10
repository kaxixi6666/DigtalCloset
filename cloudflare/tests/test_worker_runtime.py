"""Optional end-to-end checks against a local Wrangler simulator only."""
from __future__ import annotations

import base64
import json
import os
import secrets
import struct
import unittest
import urllib.error
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor


BASE = os.environ.get("CLOSET_LOCAL_WORKER_URL", "").rstrip("/")


def png_data_url(color: bytes = b"\x01\x02\x03") -> str:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    image = b"\x89PNG\r\n\x1a\n"
    image += chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0))
    image += chunk(b"IDAT", zlib.compress(b"\x00" + color))
    image += chunk(b"IEND", b"")
    return "data:image/png;base64," + base64.b64encode(image).decode()


@unittest.skipUnless(BASE.startswith(("http://127.0.0.1:", "http://localhost:")),
                     "Set CLOSET_LOCAL_WORKER_URL to a local Wrangler server")
class WorkerRuntimeTests(unittest.TestCase):
    def request(self, path: str, method: str = "GET", body: dict | None = None,
                token: str | None = None, email_hint: str | None = None):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        if email_hint:
            headers["X-Closet-User-Email"] = email_hint
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                content = response.read()
                return response.status, json.loads(content) if response.headers.get_content_type() == "application/json" else content
        except urllib.error.HTTPError as error:
            status = error.code
            error.close()
            return status, None

    def account(self):
        email = f"worker-{secrets.token_hex(8)}@example.invalid"
        password = secrets.token_urlsafe(18)
        status, account = self.request("/api/auth/register", "POST", {
            "email": email, "password": password, "username": "Test User"
        })
        self.assertEqual(status, 200)
        self.assertTrue(account["token"])
        return email, password, account

    def test_session_and_private_image_lifecycle(self):
        self.assertEqual(self.request("/api/auth/register", "POST", {
            "email": "person@example.com", "password": secrets.token_urlsafe(18)
        })[0], 503)
        email, password, first = self.account()
        _, _, second = self.account()
        token, other = first["token"], second["token"]
        self.assertEqual(self.request("/api/data/summary", email_hint=email)[0], 401)
        self.assertEqual(self.request("/api/auth/login", "POST", {"email": email, "password": "incorrect"})[0], 401)
        self.assertEqual(self.request("/api/auth/login", "POST", {"email": email, "password": password})[0], 200)
        item_payload = {"name": "Test Coat", "category": "Outerwear", "color": "Blue", "season": "Winter",
                        "purchase_date": "2026-01-01", "price": 100, "currency": "JPY", "image": png_data_url(),
                        "thumbnail": png_data_url(b"\x04\x05\x06")}
        invalid_payload = dict(item_payload, image="data:image/png;base64," + base64.b64encode(b"not an image").decode())
        self.assertEqual(self.request("/api/items", "POST", invalid_payload, token)[0], 400)
        batch_payload = dict(item_payload, name="", category="", season="")
        batch_status, batch_item = self.request("/api/items", "POST", batch_payload, token)
        self.assertEqual(batch_status, 200)
        self.assertEqual(self.request("/api/items/" + batch_item["id"], "DELETE", token=token)[0], 200)
        status, item = self.request("/api/items", "POST", item_payload, token)
        self.assertEqual(status, 200)
        _, usage_before = self.request("/api/storage/me", token=token)
        self.assertGreater(usage_before["usedBytes"], 0)
        self.assertEqual(self.request("/api/items/" + item["id"], token=other)[0], 404)
        original_status, original_image = self.request(item["image"], token=token)
        thumbnail_status, thumbnail_image = self.request(item["image"] + "?thumbnail=true", token=token)
        self.assertEqual((original_status, thumbnail_status), (200, 200))
        self.assertNotEqual(original_image, thumbnail_image)
        self.assertEqual(self.request(item["image"], token=other)[0], 404)
        bootstrap_status, bootstrap = self.request("/api/bootstrap", token=token)
        self.assertEqual(bootstrap_status, 200)
        self.assertTrue(any(entry["id"] == item["id"] for entry in bootstrap["items"]))
        self.assertEqual(self.request("/api/outfits", "POST", {"name": "Work", "item_ids": [item["id"]]}, other)[0], 400)
        self.assertEqual(self.request("/api/items/" + item["id"], "DELETE", token=token)[0], 200)
        self.assertEqual(self.request(item["image"], token=token)[0], 404)
        _, usage_after = self.request("/api/storage/me", token=token)
        self.assertLess(usage_after["usedBytes"], usage_before["usedBytes"])
        self.assertEqual(self.request("/api/auth/logout", "POST", token=token)[0], 200)
        self.assertEqual(self.request("/api/data/summary", token=token)[0], 401)

    def test_concurrent_changes_keep_storage_accounting_exact(self):
        _, _, account = self.account()
        token = account["token"]

        def used():
            return self.request("/api/storage/me", token=token)[1]["usedBytes"]

        def payload(color):
            return {"name": "Coat", "category": "Outerwear", "color": "Blue", "season": "Winter",
                    "purchase_date": "2026-01-01", "price": 1, "currency": "JPY",
                    "image": png_data_url(color)}

        size = len(base64.b64decode(png_data_url().partition(",")[2]))
        doomed = self.request("/api/items", "POST", payload(b"\x01\x02\x03"), token)[1]
        kept = self.request("/api/items", "POST", payload(b"\x01\x02\x03"), token)[1]
        self.assertEqual(used(), 2 * size)
        with ThreadPoolExecutor(max_workers=6) as pool:
            statuses = list(pool.map(
                lambda _: self.request("/api/items/" + doomed["id"], "DELETE", token=token)[0], range(6)))
        self.assertEqual(statuses, [200] * 6)
        self.assertEqual(used(), size)
        with ThreadPoolExecutor(max_workers=6) as pool:
            statuses = list(pool.map(
                lambda n: self.request("/api/items/" + kept["id"], "PUT",
                                       payload(bytes([n, n, n])), token)[0], range(10, 16)))
        self.assertIn(200, statuses)
        self.assertLessEqual(set(statuses), {200, 409})
        self.assertEqual(used(), size)

    def test_mock_verification_flows(self):
        email = f"code-{secrets.token_hex(8)}@example.com"
        password = secrets.token_urlsafe(18)
        phone = "090" + f"{secrets.randbelow(10**8):08d}"
        for kind, field, target in (("email", "email", email), ("phone", "phone", phone)):
            base = {"type": kind, field: target}
            self.assertEqual(self.request("/api/auth/send-login-code", "POST", base)[0], 404)
            status, sent = self.request("/api/auth/send-register-code", "POST", base)
            self.assertEqual((status, sent["delivery"]), (200, "mock"))
            code = sent["mockCode"]
            wrong = dict(base, code="000000", password=password)
            self.assertEqual(self.request("/api/auth/register-with-code", "POST", wrong)[0], 400)
            right = dict(base, code=code, password=password)
            status, account = self.request("/api/auth/register-with-code", "POST", right)
            self.assertEqual(status, 200)
            self.assertEqual(self.request("/api/auth/register-with-code", "POST", right)[0], 400)
            self.assertEqual(self.request("/api/auth/login", "POST", {
                "email": account["email"], "password": password})[0], 200)
            self.assertEqual(self.request("/api/auth/send-register-code", "POST", base)[0], 400)
            self.assertEqual(self.request("/api/auth/send-login-code", "POST", base)[0], 200)
            status, session = self.request("/api/auth/login-with-code", "POST", dict(base, code=code))
            self.assertEqual(status, 200)
            self.assertEqual(self.request("/api/data/summary", token=session["token"])[0], 200)
            self.assertEqual(self.request("/api/auth/login-with-code", "POST", dict(base, code=code))[0], 400)
        self.assertEqual(self.request("/api/auth/send-register-code", "POST", {
            "type": "email", "email": "someone@gmail.com"})[0], 403)

    def test_daily_upload_limit(self):
        _, _, account = self.account()
        payload = {"name": "", "category": "", "color": "Other", "season": "", "purchase_date": "",
                   "price": 0, "currency": "JPY", "image": png_data_url()}
        for _ in range(20):
            self.assertEqual(self.request("/api/items", "POST", payload, account["token"])[0], 200)
        self.assertEqual(self.request("/api/items", "POST", payload, account["token"])[0], 429)

    def test_password_login_rate_limit(self):
        email, password, _ = self.account()
        for _ in range(10):
            self.assertEqual(self.request("/api/auth/login", "POST", {
                "email": email, "password": password + "incorrect"
            })[0], 401)
        self.assertEqual(self.request("/api/auth/login", "POST", {
            "email": email, "password": password
        })[0], 429)


if __name__ == "__main__":
    unittest.main()
