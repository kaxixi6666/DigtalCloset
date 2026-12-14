"""Exercise every call the frontend makes, against a local Wrangler simulator only."""
from __future__ import annotations

import secrets
import unittest

from test_worker_runtime import BASE, WorkerRuntimeTests, png_data_url

Runtime = WorkerRuntimeTests


@unittest.skipUnless(BASE.startswith(("http://127.0.0.1:", "http://localhost:")),
                     "Set CLOSET_LOCAL_WORKER_URL to a local Wrangler server")
class FrontendContractTests(unittest.TestCase):
    request = Runtime.request
    account = Runtime.account

    def setUp(self):
        self.token = self.account()[2]["token"]

    def ok(self, path, method="GET", body=None):
        status, data = self.request(path, method, body, self.token)
        self.assertEqual(status, 200, f"{method} {path} -> {status}")
        return data

    def item(self, **changes):
        payload = {"name": "Coat", "category": "Outerwear", "color": "Blue", "season": "Winter",
                   "purchase_date": "2026-01-01", "price": 100, "currency": "JPY"}
        payload.update(changes)
        return payload

    def edit(self, item, **changes):
        return self.item(name=item["name"], image=item["image"], wear_count=item["wearCount"], **changes)

    def test_items_without_upload(self):
        plain = self.ok("/api/items", "POST", self.item(image=None))
        linked = self.ok("/api/items", "POST", self.item(image="https://example.com/a.jpg"))
        for item in (plain, linked):
            same = self.ok(f"/api/items/{item['id']}", "PUT", self.edit(item, price=5))
            self.assertEqual((same["price"], same["image"]), (5, item["image"]))
            self.ok(f"/api/items/{item['id']}", "DELETE")

    def test_edit_keeps_or_replaces_photo(self):
        item = self.ok("/api/items", "POST", self.item(image=png_data_url()))
        same = self.ok(f"/api/items/{item['id']}", "PUT", self.edit(item, price=7))
        self.assertEqual(same["image"], item["image"])
        changed = self.ok(f"/api/items/{item['id']}", "PUT",
                          self.edit(item) | {"image": png_data_url(b"\x09\x09\x09")})
        self.assertNotEqual(changed["image"], item["image"])
        linked = self.ok(f"/api/items/{item['id']}", "PUT",
                         self.edit(changed) | {"image": "https://example.com/b.jpg"})
        self.assertEqual(linked["image"], "https://example.com/b.jpg")

    def test_wear_score_sell_and_marketplace(self):
        item = self.ok("/api/items", "POST", self.item(image=png_data_url()))
        self.assertEqual(self.ok(f"/api/items/{item['id']}/wear", "POST")["wearCount"], 1)
        self.assertEqual(self.ok(f"/api/items/{item['id']}/score", "POST", {"score": 80})["score"], 80)
        listing = self.ok(f"/api/items/{item['id']}/sell", "POST", {"price": 50, "currency": "JPY"})
        again = self.ok(f"/api/items/{item['id']}/sell", "POST", {"price": 40, "currency": "JPY"})
        self.assertEqual((again["id"], again["price"]), (listing["id"], 40))
        path = f"/api/marketplace/{listing['id']}"
        self.assertEqual(self.ok(path)["wearCount"], 1)
        self.assertTrue(self.ok(path + "/favorite", "POST")["isFavorite"])
        self.assertFalse(self.ok(path + "/favorite", "POST")["isFavorite"])
        self.ok(path + "/messages", "POST", {"text": "hello"})
        self.assertEqual(self.ok(path + "/messages")[0]["text"], "hello")
        page = self.ok("/api/data/marketplace?offset=0&limit=100")
        self.assertIn(listing["id"], [entry["id"] for entry in page["items"]])
        self.ok(f"/api/items/{item['id']}", "DELETE")
        self.assertEqual(self.request(path, token=self.token)[0], 404)

    def test_listing_follows_a_replaced_photo(self):
        item = self.ok("/api/items", "POST", self.item(image=png_data_url()))
        listing = self.ok(f"/api/items/{item['id']}/sell", "POST", {"price": 50, "currency": "JPY"})
        self.ok(f"/api/items/{item['id']}", "PUT", self.edit(item) | {"image": png_data_url(b"\x05\x05\x05")})
        current = self.ok(f"/api/marketplace/{listing['id']}")["image"]
        self.assertNotEqual(current, listing["image"])
        self.assertEqual(self.request(current, token=self.token)[0], 200)

    def test_stylist_local_has_no_remote_ai(self):
        body = {"text": "Spring outfit", "language": "en"}
        self.assertEqual(self.request("/api/chat/stylist", "POST", body)[0], 401)
        self.assertEqual(self.request("/api/chat/stylist", "POST", body, self.token)[0], 503)

    def test_outfits_and_chat(self):
        item = self.ok("/api/items", "POST", self.item())
        outfit = self.ok("/api/outfits", "POST", {"name": "New Outfit", "item_ids": [item["id"]]})
        self.assertEqual(self.ok("/api/data/outfits")[0]["itemIds"], [item["id"]])
        self.ok(f"/api/outfits/{outfit['id']}", "DELETE")
        self.assertEqual(self.ok("/api/data/outfits"), [])
        self.ok("/api/chat/messages", "POST", {"text": "hi", "sender": "me"})
        self.assertEqual(self.ok("/api/data/messages")[0]["text"], "hi")

    def test_every_language_offered_by_settings(self):
        for language in ("ja", "en", "zh"):
            self.assertEqual(self.ok("/api/settings/language", "PUT", {"language": language})["language"], language)
            self.assertEqual(self.ok("/api/data/summary")["settings"]["language"], language)
        self.assertEqual(self.request("/api/settings/language", "PUT", {"language": "th"}, self.token)[0], 400)
        self.assertEqual(self.ok("/api/data/summary")["settings"]["language"], "zh")

    def test_profile_fields_can_be_cleared(self):
        filled = {"username": "Mika", "gender": "female", "birthday": "2000-01-01", "address": "Nara"}
        self.assertEqual(self.ok("/api/profile", "PUT", filled)["address"], "Nara")
        cleared = self.ok("/api/profile", "PUT", {"username": "", "gender": "", "birthday": "", "address": "  "})
        self.assertEqual((cleared["username"], cleared["gender"], cleared["birthday"], cleared["address"]),
                         ("Mika", None, None, None))

    def test_avatar_upload_replace_and_remove(self):
        first = self.ok("/api/profile/avatar", "PUT", {"avatarUrl": png_data_url()})["avatarUrl"]
        self.assertEqual(self.request(first, token=self.token)[0], 200)
        second = self.ok("/api/profile/avatar", "PUT", {"avatarUrl": png_data_url(b"\x07\x07\x07")})["avatarUrl"]
        self.assertEqual(self.request(first, token=self.token)[0], 404)
        self.assertEqual(self.ok("/api/data/summary")["profile"]["avatarUrl"], second)
        self.assertIsNone(self.ok("/api/profile/avatar", "PUT", {"avatarUrl": None})["avatarUrl"])
        self.assertEqual(self.ok("/api/storage/me")["usedBytes"], 0)

    def test_summary_membership_and_item_limit_message(self):
        self.assertEqual(self.ok("/api/membership/me")["itemLimit"], 50)
        for _ in range(50):
            self.ok("/api/items", "POST", self.item())
        self.assertEqual(self.ok("/api/data/summary")["profile"]["totalItems"], 50)
        page = self.ok("/api/data/closet?offset=30&limit=30")
        self.assertEqual((len(page["items"]), page["hasMore"]), (20, False))
        self.assertEqual(self.request("/api/items", "POST", self.item(), self.token)[0], 429)


if __name__ == "__main__":
    unittest.main()
