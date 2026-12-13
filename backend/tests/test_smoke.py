from __future__ import annotations

import importlib.util
import os
import sys
import types
import unittest
from contextlib import ExitStack
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

fake_psycopg = types.ModuleType("psycopg")
fake_psycopg.Connection = object
fake_psycopg.connect = lambda *args, **kwargs: None
sys.modules.setdefault("psycopg", fake_psycopg)

fake_psycopg_rows = types.ModuleType("psycopg.rows")
fake_psycopg_rows.dict_row = object()
sys.modules.setdefault("psycopg.rows", fake_psycopg_rows)

if importlib.util.find_spec("pydantic") is None:
    fake_pydantic = types.ModuleType("pydantic")

    class FakeBaseModel:
        def __init__(self, **kwargs):
            annotations: dict[str, object] = {}
            for cls in reversed(type(self).mro()):
                annotations.update(getattr(cls, "__annotations__", {}))

            for field_name in annotations:
                if field_name in kwargs:
                    setattr(self, field_name, kwargs[field_name])
                elif hasattr(type(self), field_name):
                    setattr(self, field_name, getattr(type(self), field_name))
                else:
                    raise TypeError(f"Missing required field: {field_name}")

            for field_name, value in kwargs.items():
                if field_name not in annotations:
                    setattr(self, field_name, value)

    fake_pydantic.BaseModel = FakeBaseModel
    sys.modules.setdefault("pydantic", fake_pydantic)

if importlib.util.find_spec("fastapi") is None:
    fake_fastapi = types.ModuleType("fastapi")

    class FakeHTTPException(Exception):
        def __init__(self, status_code: int, detail: str):
            super().__init__(detail)
            self.status_code = status_code
            self.detail = detail

    class FakeFastAPI:
        def __init__(self, *args, **kwargs):
            pass

        def add_middleware(self, *args, **kwargs):
            pass

        def include_router(self, *args, **kwargs):
            pass

        def on_event(self, *_args, **_kwargs):
            return lambda function: function

        def middleware(self, *_args, **_kwargs):
            return lambda function: function

        def get(self, *_args, **_kwargs):
            return lambda function: function

        def post(self, *_args, **_kwargs):
            return lambda function: function

        def put(self, *_args, **_kwargs):
            return lambda function: function

        def delete(self, *_args, **_kwargs):
            return lambda function: function

    class FakeAPIRouter(FakeFastAPI):
        def __init__(self, *args, **kwargs):
            pass

    fake_fastapi.FastAPI = FakeFastAPI
    fake_fastapi.APIRouter = FakeAPIRouter
    fake_fastapi.Header = lambda default=None: default
    fake_fastapi.Query = lambda default=None, **_kwargs: default
    fake_fastapi.HTTPException = FakeHTTPException
    sys.modules.setdefault("fastapi", fake_fastapi)

    fake_fastapi_middleware = types.ModuleType("fastapi.middleware")
    sys.modules.setdefault("fastapi.middleware", fake_fastapi_middleware)

    fake_fastapi_cors = types.ModuleType("fastapi.middleware.cors")
    fake_fastapi_cors.CORSMiddleware = object
    sys.modules.setdefault("fastapi.middleware.cors", fake_fastapi_cors)

    fake_starlette = types.ModuleType("starlette")
    fake_starlette_responses = types.ModuleType("starlette.responses")
    class FakeResponse:
        def __init__(self, content=None, media_type=None, headers=None, status_code=200):
            self.body = content if content is not None else b""
            self.media_type = media_type
            self.headers = {key.lower(): value for key, value in (headers or {}).items()}
            self.status_code = status_code
    fake_starlette_responses.Response = FakeResponse
    sys.modules.setdefault("starlette", fake_starlette)
    sys.modules.setdefault("starlette.responses", fake_starlette_responses)

BACKEND_MAIN_PATH = Path(__file__).resolve().parents[1] / "main.py"
spec = importlib.util.spec_from_file_location("backend_main", BACKEND_MAIN_PATH)
backend_main = importlib.util.module_from_spec(spec)
assert spec and spec.loader
sys.modules["backend_main"] = backend_main
spec.loader.exec_module(backend_main)

from app.routers import auth as auth_router_module
from app.routers import chat as chat_router_module
from app.routers import items as items_router_module
from app.routers import marketplace as marketplace_router_module
from app.routers import outfits as outfits_router_module
from app.routers import profile as profile_router_module
from app.routers import settings as settings_router_module
from app.services import auth_service, chat_service, item_service, marketplace_service, outfit_service, profile_service, settings_service


class FakeDB:
    def __init__(self) -> None:
        self.users_by_email = {
            "maya@example.com": {
                "id": 1,
                "username": "Maya Chen",
                "email": "maya@example.com",
                "phone": None,
                "password": "password123",
                "avatar_url": None,
                "gender": None,
                "birthday": None,
                "address": None,
            },
            "alex@example.com": {
                "id": 2,
                "username": "Alex",
                "email": "alex@example.com",
                "phone": None,
                "password": "password123",
                "avatar_url": None,
                "gender": None,
                "birthday": None,
                "address": None,
            }
        }
        self.items_by_id = {
            "seed1": {
                "id": "seed1",
                "user_id": 1,
                "name": "Seed Cardigan",
                "category": "Tops",
                "color": "Beige",
                "brand": "Uniqlo",
                "image": "https://example.com/seed.jpg",
                "price": 48.0,
                "currency": "USD",
                "is_favorite": False,
                "season": "Winter",
                "purchase_date": "2026-01-10",
                "wear_count": 2,
                "score": None,
                "created_at": "2026-01-10T10:00:00",
            }
        }
        self.marketplace_by_id: dict[str, dict[str, object]] = {}
        self.marketplace_favorites: set[tuple[int, str]] = set()
        self.outfits_by_id: dict[str, dict[str, object]] = {}
        self.settings_by_user_id = {1: "en"}
        self.verification_codes: list[dict[str, object]] = []
        self.next_verification_code_id = 1


class BackendSmokeTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = FakeDB()
        self.uuid_values = iter(
            [
                "newitem01deadbeef",
                "listing01deadbeef",
                "token01deadbeef",
                "token02deadbeef",
            ]
        )
        self.patches = self._build_patches()
        self.patches.__enter__()
        self.addCleanup(self.patches.__exit__, None, None, None)

    def _build_patches(self):
        @contextmanager
        def fake_get_db():
            yield self.db

        def fake_require_user(_connection, email):
            normalized_email = (email or "").strip().lower()
            user = self.db.users_by_email.get(normalized_email)
            if not user:
                raise backend_main.HTTPException(status_code=401, detail="User not found")
            return {key: user[key] for key in ("id", "username", "email", "avatar_url", "gender", "birthday", "address")}

        def fake_fetch_bootstrap(_connection, user):
            user_id = user["id"]
            items = [
                backend_main.parse_item(item)
                for item in self.db.items_by_id.values()
                if item["user_id"] == user_id
            ]
            listings = [
                backend_main.parse_listing(
                    {
                        **listing,
                        "viewer_is_favorite": (user_id, str(listing["id"])) in self.db.marketplace_favorites,
                    }
                )
                for listing in self.db.marketplace_by_id.values()
            ]
            outfits = [
                {
                    "id": outfit["id"],
                    "name": outfit["name"],
                    "itemIds": list(outfit["item_ids"]),
                    "createdDate": outfit["created_date"],
                }
                for outfit in self.db.outfits_by_id.values()
                if outfit["user_id"] == user_id
            ]
            return {
                "items": items,
                "marketplaceItems": listings,
                "outfits": outfits,
                "messages": [],
                "profile": {
                    "id": user["id"],
                    "username": user["username"],
                    "email": user["email"],
                    "avatarUrl": profile_service.avatar_reference(user),
                    "gender": user.get("gender"),
                    "birthday": user.get("birthday"),
                    "address": user.get("address"),
                    "totalItems": len(items),
                    "listings": len([listing for listing in listings if listing["ownerUserId"] == user["id"]]),
                    "favorites": len([item for item in items if item["isFavorite"]])
                    + len([favorite for favorite in self.db.marketplace_favorites if favorite[0] == user_id]),
                },
                "settings": {"language": self.db.settings_by_user_id.get(user_id, "en")},
            }

        def fake_fetch_one(_connection, query, params=()):
            normalized = " ".join(query.lower().split())

            if "select count(*) as owned_count from closet_items" in normalized:
                user_id, item_ids = params
                return {"owned_count": sum(
                    item_id in self.db.items_by_id and self.db.items_by_id[item_id]["user_id"] == user_id
                    for item_id in item_ids
                )}

            if "select membership_type, membership_expires_at from users where id = %s" in normalized:
                user = next((user for user in self.db.users_by_email.values() if user["id"] == params[0]), None)
                return None if user is None else {
                    "membership_type": user.get("membership_type", "free"),
                    "membership_expires_at": user.get("membership_expires_at"),
                }

            if "select count(*)" in normalized and "from closet_items where user_id = %s" in normalized:
                return {"item_count": sum(item["user_id"] == params[0] for item in self.db.items_by_id.values())}

            if ", password from users where email = %s" in normalized:
                return self.db.users_by_email.get(params[0])

            if "select id from users where email = %s" in normalized:
                email = params[0]
                user = self.db.users_by_email.get(email)
                return None if not user else {"id": user["id"]}

            if "from users where email = %s" in normalized and "password = %s" not in normalized:
                email = params[0]
                user = self.db.users_by_email.get(email)
                return None if not user else {key: user[key] for key in ("id", "username", "email", "avatar_url", "gender", "birthday", "address")}

            if "select id from users where phone = %s" in normalized:
                phone = params[0]
                for user in self.db.users_by_email.values():
                    if user.get("phone") == phone:
                        return {"id": user["id"]}
                return None

            if "from users where phone = %s" in normalized:
                phone = params[0]
                for user in self.db.users_by_email.values():
                    if user.get("phone") == phone:
                        return {key: user[key] for key in ("id", "username", "email", "avatar_url", "gender", "birthday", "address")}
                return None

            if "insert into users" in normalized and "returning id, username, email" in normalized:
                username, email, password = params
                next_id = max([user["id"] for user in self.db.users_by_email.values()], default=0) + 1
                user = {
                    "id": next_id,
                    "username": username,
                    "email": email,
                    "phone": None,
                    "password": password,
                    "avatar_url": None,
                    "gender": None,
                    "birthday": None,
                    "address": None,
                }
                self.db.users_by_email[email] = user
                return {key: user[key] for key in ("id", "username", "email", "avatar_url")}

            if "select id, target, type, code, expires_at, used, created_at from verification_codes" in normalized:
                target, verification_type = params
                matching_codes = [
                    entry
                    for entry in self.db.verification_codes
                    if entry["target"] == target and entry["type"] == verification_type and not entry["used"]
                ]
                if not matching_codes:
                    return None
                matching_codes.sort(key=lambda entry: entry["created_at"], reverse=True)
                latest = matching_codes[0]
                return {
                    key: latest[key]
                    for key in ("id", "target", "type", "code", "expires_at", "used", "created_at")
                }

            if "from users where id = %s" in normalized:
                user_id = params[0]
                for user in self.db.users_by_email.values():
                    if user["id"] == user_id:
                        return {key: user[key] for key in ("id", "username", "email", "avatar_url", "gender", "birthday", "address")}
                return None

            if "from users order by id limit 1" in normalized:
                user = min(self.db.users_by_email.values(), key=lambda entry: entry["id"], default=None)
                return None if not user else {key: user[key] for key in ("id", "username", "email", "avatar_url", "gender", "birthday", "address")}

            if "select * from closet_items where id = %s and user_id = %s" in normalized:
                item_id, user_id = params
                item = self.db.items_by_id.get(item_id)
                return item if item and item["user_id"] == user_id else None

            if "select * from closet_items where id = %s" in normalized:
                return self.db.items_by_id.get(params[0])

            if "select * from marketplace_listings where item_id = %s" in normalized:
                item_id = params[0]
                for listing in self.db.marketplace_by_id.values():
                    if listing["item_id"] == item_id:
                        return listing
                return None

            if "select * from marketplace_listings where id = %s" in normalized:
                return self.db.marketplace_by_id.get(params[0])

            if "select id from marketplace_listings where id = %s" in normalized:
                listing = self.db.marketplace_by_id.get(params[0])
                return {"id": params[0]} if listing else None

            if "select id from marketplace_favorites where user_id = %s and listing_id = %s" in normalized:
                user_id, listing_id = params
                return {"id": 1} if (user_id, listing_id) in self.db.marketplace_favorites else None

            if "select l.*, (mf.user_id is not null) as viewer_is_favorite" in normalized:
                user_id, listing_id = params
                listing = self.db.marketplace_by_id.get(listing_id)
                if not listing:
                    return None
                return {
                    **listing,
                    "viewer_is_favorite": (user_id, listing_id) in self.db.marketplace_favorites,
                    "purchase_date": "",
                    "wear_count": 0,
                }

            if "select id from outfits where id = %s and user_id = %s" in normalized:
                outfit_id, user_id = params
                outfit = self.db.outfits_by_id.get(outfit_id)
                return {"id": outfit_id} if outfit and outfit["user_id"] == user_id else None

            return None

        def fake_execute(_connection, query, params=()):
            normalized = " ".join(query.lower().split())

            if "update users set password =" in normalized:
                digest, owner = params
                next(u for u in self.db.users_by_email.values() if u["id"] == owner)["password"] = digest
                return

            if "insert into closet_items" in normalized:
                (
                    item_id,
                    user_id,
                    name,
                    category,
                    color,
                    brand,
                    image,
                    price,
                    currency,
                    season,
                    purchase_date,
                    created_at,
                ) = params
                self.db.items_by_id[item_id] = {
                    "id": item_id,
                    "user_id": user_id,
                    "name": name,
                    "category": category,
                    "color": color,
                    "brand": brand,
                    "image": image,
                    "price": price,
                    "currency": currency,
                    "is_favorite": False,
                    "season": season,
                    "purchase_date": purchase_date,
                    "wear_count": 0,
                    "score": None,
                    "created_at": created_at,
                }
                return

            if "update closet_items set name = %s," in normalized:
                (
                    name,
                    category,
                    color,
                    image,
                    price,
                    currency,
                    season,
                    purchase_date,
                    wear_count,
                    item_id,
                    user_id,
                ) = params
                item = self.db.items_by_id.get(item_id)
                if item and item["user_id"] == user_id:
                    item.update(
                        {
                            "name": name,
                            "category": category,
                            "color": color,
                            "image": image,
                            "price": price,
                            "currency": currency,
                            "season": season,
                            "purchase_date": purchase_date,
                            "wear_count": wear_count,
                        }
                    )
                return

            if "update marketplace_listings set name = %s," in normalized:
                name, category, color, image, season, item_id, user_id = params
                for listing in self.db.marketplace_by_id.values():
                    if listing["item_id"] == item_id and listing["user_id"] == user_id:
                        listing.update(
                            {
                                "name": name,
                                "category": category,
                                "color": color,
                                "image": image,
                                "season": season,
                            }
                        )
                return

            if "update closet_items set wear_count = wear_count + 1" in normalized:
                item_id, user_id = params
                item = self.db.items_by_id.get(item_id)
                if item and item["user_id"] == user_id:
                    item["wear_count"] += 1
                return

            if "insert into marketplace_listings" in normalized:
                (
                    listing_id,
                    user_id,
                    item_id,
                    name,
                    category,
                    color,
                    brand,
                    image,
                    price,
                    currency,
                    seller,
                    condition_label,
                    distance_label,
                    season,
                    created_at,
                ) = params
                self.db.marketplace_by_id[listing_id] = {
                    "id": listing_id,
                    "user_id": user_id,
                    "item_id": item_id,
                    "name": name,
                    "category": category,
                    "color": color,
                    "brand": brand,
                    "image": image,
                    "price": price,
                    "currency": currency,
                    "seller": seller,
                    "condition_label": condition_label,
                    "distance_label": distance_label,
                    "season": season,
                    "is_favorite": False,
                    "is_nearby": True,
                    "created_at": created_at,
                }
                return

            if "insert into outfits" in normalized:
                outfit_id, user_id, name, created_date, created_at = params
                self.db.outfits_by_id[outfit_id] = {
                    "id": outfit_id,
                    "user_id": user_id,
                    "name": name,
                    "created_date": created_date,
                    "created_at": created_at,
                    "item_ids": [],
                }
                return

            if "insert into outfit_items" in normalized:
                outfit_id, item_id = params
                self.db.outfits_by_id[outfit_id]["item_ids"].append(item_id)
                return

            if "delete from outfits where id = %s and user_id = %s" in normalized:
                outfit_id, user_id = params
                outfit = self.db.outfits_by_id.get(outfit_id)
                if outfit and outfit["user_id"] == user_id:
                    del self.db.outfits_by_id[outfit_id]
                return

            if "delete from closet_items where id = %s and user_id = %s" in normalized:
                item_id, user_id = params
                item = self.db.items_by_id.get(item_id)
                if item and item["user_id"] == user_id:
                    del self.db.items_by_id[item_id]
                return

            if "delete from marketplace_listings where item_id = %s" in normalized:
                item_id = params[0]
                listing_ids = [
                    listing_id
                    for listing_id, listing in self.db.marketplace_by_id.items()
                    if listing["item_id"] == item_id
                ]
                for listing_id in listing_ids:
                    del self.db.marketplace_by_id[listing_id]
                    self.db.marketplace_favorites = {
                        favorite for favorite in self.db.marketplace_favorites if favorite[1] != listing_id
                    }
                return

            if "insert into marketplace_favorites" in normalized:
                user_id, listing_id, _created_at = params
                self.db.marketplace_favorites.add((user_id, listing_id))
                return

            if "delete from marketplace_favorites where user_id = %s and listing_id = %s" in normalized:
                user_id, listing_id = params
                self.db.marketplace_favorites.discard((user_id, listing_id))
                return

            if "delete from outfit_items where item_id = %s" in normalized:
                item_id = params[0]
                for outfit in self.db.outfits_by_id.values():
                    outfit["item_ids"] = [existing for existing in outfit["item_ids"] if existing != item_id]
                return

            if "insert into settings" in normalized:
                user_id, language = params
                self.db.settings_by_user_id[user_id] = language
                return

            if "insert into verification_codes" in normalized:
                target, verification_type, code, expires_at, created_at = params
                self.db.verification_codes.append(
                    {
                        "id": self.db.next_verification_code_id,
                        "target": target,
                        "type": verification_type,
                        "code": code,
                        "expires_at": expires_at,
                        "used": False,
                        "created_at": created_at,
                    }
                )
                self.db.next_verification_code_id += 1
                return

            if "update verification_codes set used = true where target = %s and type = %s and used = false" in normalized:
                target, verification_type = params
                for entry in self.db.verification_codes:
                    if entry["target"] == target and entry["type"] == verification_type and not entry["used"]:
                        entry["used"] = True
                return

            if "update verification_codes set used = true where id = %s" in normalized:
                verification_code_id = params[0]
                for entry in self.db.verification_codes:
                    if entry["id"] == verification_code_id:
                        entry["used"] = True
                        break
                return

            if "update settings set language = %s where id = %s" in normalized:
                language, user_id = params
                self.db.settings_by_user_id[user_id] = language

            if "update users set phone = %s where id = %s" in normalized:
                phone, user_id = params
                for user in self.db.users_by_email.values():
                    if user["id"] == user_id:
                        user["phone"] = phone
                        break
                return

            if "update users set avatar_url = %s where id = %s" in normalized:
                avatar_url, user_id = params
                for user in self.db.users_by_email.values():
                    if user["id"] == user_id:
                        user["avatar_url"] = avatar_url
                        break
                return

            if "update users set username = %s, gender = %s, birthday = %s, address = %s where id = %s" in normalized:
                username, gender, birthday, address, user_id = params
                for user in self.db.users_by_email.values():
                    if user["id"] == user_id:
                        user["username"] = username
                        user["gender"] = gender
                        user["birthday"] = birthday
                        user["address"] = address
                        break
                return

        def fake_uuid4():
            class FakeUUID:
                def __init__(self, value):
                    self.hex = value

            return FakeUUID(next(self.uuid_values))

        stack = ExitStack()
        stack.enter_context(
            patch.multiple(
                backend_main,
                init_db=lambda: None,
                get_db=fake_get_db,
                require_user=fake_require_user,
                fetch_bootstrap=fake_fetch_bootstrap,
                fetch_one=fake_fetch_one,
                execute=fake_execute,
            )
        )
        stack.enter_context(
            patch.multiple(
                auth_service,
                require_user=fake_require_user,
                fetch_one=fake_fetch_one,
                execute=fake_execute,
                token_urlsafe=lambda _size: "test-session-token",
                randbelow=lambda _upper_bound: 123456,
            )
        )
        stack.enter_context(
            patch.multiple(
                item_service,
                fetch_one=fake_fetch_one,
                execute=fake_execute,
                uuid4=fake_uuid4,
            )
        )
        stack.enter_context(
            patch.multiple(
                marketplace_service,
                fetch_one=fake_fetch_one,
                fetch_all=lambda _connection, query, params=(): [],
                execute=fake_execute,
            )
        )
        stack.enter_context(
            patch.multiple(
                profile_service,
                fetch_one=fake_fetch_one,
                execute=fake_execute,
            )
        )
        stack.enter_context(
            patch.multiple(
                settings_service,
                execute=fake_execute,
            )
        )
        stack.enter_context(
            patch.multiple(
                outfit_service,
                fetch_one=fake_fetch_one,
                execute=fake_execute,
                uuid4=fake_uuid4,
            )
        )
        stack.enter_context(
            patch.multiple(
                chat_service,
                fetch_one=fake_fetch_one,
            )
        )
        stack.enter_context(patch.multiple(auth_router_module, get_db=fake_get_db))
        stack.enter_context(patch.multiple(chat_router_module, get_db=fake_get_db))
        stack.enter_context(patch.multiple(items_router_module, get_db=fake_get_db))
        stack.enter_context(patch.multiple(marketplace_router_module, get_db=fake_get_db))
        stack.enter_context(patch.multiple(outfits_router_module, get_db=fake_get_db))
        stack.enter_context(patch.multiple(profile_router_module, get_db=fake_get_db))
        stack.enter_context(patch.multiple(settings_router_module, get_db=fake_get_db))
        return stack

    def test_flow_a_add_item_save_then_visible_in_clothing_list(self):
        with self.subTest("happy path"):
            created_item = backend_main.create_item(
                backend_main.ItemCreate(
                    name="Smoke Test Coat",
                    category="Outerwear",
                    color="Brown",
                    season="Winter",
                    purchase_date="2026-04-02",
                    price=100,
                    currency="RMB",
                    image="data:image/jpeg;base64,smoke",
                ),
                "maya@example.com",
            )
            payload = backend_main.get_bootstrap("maya@example.com")
            self.assertTrue(any(item["id"] == created_item["id"] for item in payload["items"]))

        with self.subTest("invalid input"):
            with self.assertRaises(Exception):
                backend_main.ItemCreate(
                    category="Outerwear",
                    color="Brown",
                    season="Winter",
                    purchase_date="2026-04-02",
                    price=100,
                    currency="RMB",
                    image="data:image/jpeg;base64,smoke",
                )

    def test_add_item_respects_membership_limits_with_dictionary_count_rows(self):
        for plan, count, allowed in (
            ("free", 0, True), ("free", 49, True), ("free", 50, False),
            ("yearly", 299, True), ("yearly", 300, False),
        ):
            with self.subTest(plan=plan, count=count):
                self.db = FakeDB()
                user = self.db.users_by_email["maya@example.com"]
                user["membership_type"] = plan
                user["membership_expires_at"] = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(days=1) if plan == "yearly" else None
                template = next(iter(self.db.items_by_id.values())).copy()
                self.db.items_by_id = {
                    f"existing-{index}": {**template, "id": f"existing-{index}", "user_id": user["id"]}
                    for index in range(count)
                }
                # Other accounts' items must not consume this user's capacity.
                self.db.items_by_id["other-user-item"] = {**template, "id": "other-user-item", "user_id": 999}
                payload = backend_main.ItemCreate(
                    name="服", category="Tops", color="Other", season="Spring/Summer",
                    purchase_date="", price=0, currency="JPY", image="data:image/jpeg;base64,test",
                )
                if allowed:
                    created = items_router_module.create_item(payload, "maya@example.com")
                    refreshed = backend_main.get_bootstrap("maya@example.com")
                    self.assertEqual(len(refreshed["items"]), count + 1)
                    self.assertTrue(any(item["id"] == created["id"] for item in refreshed["items"]))
                    self.assertEqual(created["image"], payload.image)
                else:
                    with self.assertRaises(backend_main.HTTPException) as error:
                        items_router_module.create_item(payload, "maya@example.com")
                    self.assertEqual(error.exception.status_code, 429)
                    self.assertEqual(len(self.db.items_by_id), count + 1)

    def test_flow_b_edit_item_save_then_persists_after_reload(self):
        with self.subTest("happy path regression"):
            updated_item = backend_main.update_item(
                "seed1",
                backend_main.ItemUpdate(
                    name="Updated Cardigan",
                    category="Outerwear",
                    color="Gray",
                    season="Winter/Spring",
                    purchase_date="2026-02-14",
                    price=88,
                    currency="EUR",
                    image="https://example.com/updated.jpg",
                ),
                "maya@example.com",
            )
            self.assertEqual(updated_item["name"], "Updated Cardigan")
            self.assertEqual(updated_item["price"], 88)
            self.assertEqual(updated_item["currency"], "EUR")

            payload = backend_main.get_bootstrap("maya@example.com")
            refreshed = next(item for item in payload["items"] if item["id"] == "seed1")
            self.assertEqual(refreshed["name"], "Updated Cardigan")
            self.assertEqual(refreshed["purchaseDate"], "2026-02-14")
            self.assertEqual(refreshed["category"], "Outerwear")

        with self.subTest("invalid input regression"):
            with self.assertRaises(backend_main.HTTPException) as error:
                backend_main.update_item(
                    "missing-item",
                    backend_main.ItemUpdate(
                        name="Updated Cardigan",
                        category="Outerwear",
                        color="Gray",
                        season="Winter",
                        purchase_date="2026-02-14",
                        price=88,
                        currency="EUR",
                        image="https://example.com/updated.jpg",
                    ),
                    "maya@example.com",
                )
            self.assertEqual(error.exception.status_code, 404)

    def test_flow_c_delete_item_then_removed_from_ui_and_backend_fetch(self):
        created_item = backend_main.create_item(
            backend_main.ItemCreate(
                name="Delete Me",
                category="Tops",
                color="Blue",
                season="Summer",
                purchase_date="2026-04-02",
                price=52,
                currency="USD",
                image=None,
            ),
            "maya@example.com",
        )

        with self.subTest("happy path"):
            response = backend_main.delete_item(created_item["id"], "maya@example.com")
            payload = backend_main.get_bootstrap("maya@example.com")
            self.assertEqual(response, {"ok": True})
            self.assertFalse(any(item["id"] == created_item["id"] for item in payload["items"]))

        with self.subTest("backend fetch no longer returns it"):
            with self.assertRaises(backend_main.HTTPException) as error:
                backend_main.get_item(created_item["id"], "maya@example.com")
            self.assertEqual(error.exception.status_code, 404)
            self.assertEqual(error.exception.detail, "Item not found")

    def test_flow_d_asset_value_updates_after_adding_item(self):
        starting_payload = backend_main.get_bootstrap("maya@example.com")
        starting_total = sum(item["price"] for item in starting_payload["items"] if item["currency"] == "USD")

        with self.subTest("happy path"):
            backend_main.create_item(
                backend_main.ItemCreate(
                    name="Value Test Tee",
                    category="Tops",
                    color="White",
                    season="Spring",
                    purchase_date="2026-04-02",
                    price=52,
                    currency="USD",
                    image=None,
                ),
                "maya@example.com",
            )
            refreshed_payload = backend_main.get_bootstrap("maya@example.com")
            refreshed_total = sum(item["price"] for item in refreshed_payload["items"] if item["currency"] == "USD")
            self.assertEqual(refreshed_total, starting_total + 52)

        with self.subTest("unauthenticated add does not change total"):
            with self.assertRaises(backend_main.HTTPException) as error:
                backend_main.create_item(
                    backend_main.ItemCreate(
                        name="Denied Tee",
                        category="Tops",
                        color="White",
                        season="Spring",
                        purchase_date="2026-04-02",
                        price=999,
                        currency="USD",
                        image=None,
                    ),
                    "unknown@example.com",
                )
            latest_payload = backend_main.get_bootstrap("maya@example.com")
            latest_total = sum(item["price"] for item in latest_payload["items"] if item["currency"] == "USD")
            self.assertEqual(error.exception.status_code, 401)
            self.assertEqual(latest_total, starting_total + 52)

    def test_flow_e_unauthenticated_user_on_protected_page_is_redirected_or_denied(self):
        with self.subTest("frontend protected route redirects"):
            routes_source = (Path(__file__).resolve().parents[2] / "frontend" / "src" / "app" / "routes.tsx").read_text()
            self.assertIn('Navigate to="/login"', routes_source)
            self.assertIn("if (!hasAuthSession())", routes_source)

        with self.subTest("backend protected bootstrap is denied"):
            with self.assertRaises(backend_main.HTTPException) as error:
                backend_main.get_bootstrap("unknown@example.com")
            self.assertEqual(error.exception.status_code, 401)
            self.assertEqual(error.exception.detail, "User not found")

        with self.subTest("backend protected bootstrap rejects missing email"):
            with self.assertRaises(backend_main.HTTPException) as error:
                backend_main.get_bootstrap(None)
            self.assertEqual(error.exception.status_code, 401)
            self.assertEqual(error.exception.detail, "User not found")

    def test_marketplace_favorites_are_scoped_by_authenticated_email(self):
        created_item = backend_main.create_item(
            backend_main.ItemCreate(
                name="Shared Marketplace Coat",
                category="Outerwear",
                color="Brown",
                season="Winter",
                purchase_date="2026-04-02",
                price=120,
                currency="USD",
                image=None,
            ),
            "maya@example.com",
        )
        listing = backend_main.sell_item(
            created_item["id"],
            backend_main.ItemSellPayload(price=80, currency="USD"),
            "maya@example.com",
        )

        with self.subTest("another user can favorite without changing my favorite state"):
            alex_listing = backend_main.toggle_marketplace_favorite(listing["id"], "alex@example.com")
            maya_payload = backend_main.get_bootstrap("maya@example.com")
            alex_payload = backend_main.get_bootstrap("alex@example.com")

            maya_listing = next(item for item in maya_payload["marketplaceItems"] if item["id"] == listing["id"])
            alex_bootstrap_listing = next(item for item in alex_payload["marketplaceItems"] if item["id"] == listing["id"])

            self.assertTrue(alex_listing["isFavorite"])
            self.assertFalse(maya_listing["isFavorite"])
            self.assertTrue(alex_bootstrap_listing["isFavorite"])
            self.assertEqual(maya_payload["profile"]["favorites"], 0)
            self.assertEqual(alex_payload["profile"]["favorites"], 1)

        with self.subTest("unfavoriting only affects the same authenticated user"):
            backend_main.toggle_marketplace_favorite(listing["id"], "alex@example.com")
            alex_payload = backend_main.get_bootstrap("alex@example.com")
            alex_bootstrap_listing = next(item for item in alex_payload["marketplaceItems"] if item["id"] == listing["id"])

            self.assertFalse(alex_bootstrap_listing["isFavorite"])
            self.assertEqual(alex_payload["profile"]["favorites"], 0)

    def test_profile_avatar_is_saved_and_returned_in_bootstrap(self):
        avatar_url = "data:image/jpeg;base64,avatar"

        with self.subTest("avatar upload persists to profile"):
            updated = backend_main.update_profile_avatar(
                backend_main.ProfileAvatarUpdate(avatarUrl=avatar_url),
                "maya@example.com",
            )
            payload = backend_main.get_bootstrap("maya@example.com")

            self.assertEqual(updated["avatarUrl"], profile_service.avatar_reference({"id": 1, "avatar_url": avatar_url}))
            self.assertEqual(payload["profile"]["avatarUrl"], updated["avatarUrl"])

        with self.subTest("empty avatar clears stored profile avatar"):
            backend_main.update_profile_avatar(
                backend_main.ProfileAvatarUpdate(avatarUrl=""),
                "maya@example.com",
            )
            payload_after_clear = backend_main.get_bootstrap("maya@example.com")

            self.assertIsNone(payload_after_clear["profile"]["avatarUrl"])

    def test_profile_details_are_saved_and_returned_in_bootstrap(self):
        updated = backend_main.update_profile_details(
            backend_main.ProfileDetailsUpdate(
                username="Maya Lane",
                gender="Female",
                birthday="1998-08-06",
                address="Tokyo",
            ),
            "maya@example.com",
        )
        payload = backend_main.get_bootstrap("maya@example.com")

        self.assertEqual(updated["username"], "Maya Lane")
        self.assertEqual(updated["gender"], "Female")
        self.assertEqual(updated["birthday"], "1998-08-06")
        self.assertEqual(updated["address"], "Tokyo")
        self.assertEqual(payload["profile"]["username"], "Maya Lane")
        self.assertEqual(payload["profile"]["gender"], "Female")
        self.assertEqual(payload["profile"]["birthday"], "1998-08-06")
        self.assertEqual(payload["profile"]["address"], "Tokyo")

    def test_parse_cors_allow_origins_defaults_to_wildcard(self):
        self.assertEqual(backend_main.parse_cors_allow_origins(None), ["*"])
        self.assertEqual(backend_main.parse_cors_allow_origins(""), ["*"])

    def test_parse_cors_allow_origins_splits_csv(self):
        self.assertEqual(
            backend_main.parse_cors_allow_origins("https://a.example, https://b.example "),
            ["https://a.example", "https://b.example"],
        )

    def test_register_verification_code_flow_supports_email_and_phone_without_changing_login(self):
        with self.subTest("email registration with verification code"):
            send_response = auth_router_module.send_register_code(
                auth_router_module.SendRegisterCodePayload(type="email", email="newuser@example.com")
            )
            self.assertEqual(send_response, {"ok": True, "expiresIn": 300, "delivery": "log"})
            self.assertEqual(self.db.verification_codes[-1]["code"], "123456")

            result = auth_router_module.register_with_code(
                auth_router_module.RegisterWithCodePayload(
                    type="email",
                    email="newuser@example.com",
                    code="123456",
                    password="secret123",
                )
            )

            self.assertEqual(result["email"], "newuser@example.com")
            self.assertTrue(self.db.verification_codes[-1]["used"])
            self.assertEqual(self.db.settings_by_user_id[result["id"]], "en")

            login_result = auth_router_module.login(
                auth_router_module.AuthPayload(email="newuser@example.com", password="secret123")
            )
            self.assertEqual(login_result["email"], "newuser@example.com")

        with self.subTest("phone registration with verification code reuses login endpoint"):
            send_response = auth_router_module.send_register_code(
                auth_router_module.SendRegisterCodePayload(type="phone", phone="+81 90-1234-5678")
            )
            self.assertEqual(send_response, {"ok": True, "expiresIn": 300, "delivery": "mock"})

            result = auth_router_module.register_with_code(
                auth_router_module.RegisterWithCodePayload(
                    type="phone",
                    phone="+81 90-1234-5678",
                    code="123456",
                    password="phonepass",
                )
            )

            self.assertEqual(result["email"], "phone-819012345678@mock.local")
            self.assertEqual(self.db.users_by_email[result["email"]]["phone"], "+819012345678")

            login_result = auth_router_module.login(
                auth_router_module.AuthPayload(email=result["email"], password="phonepass")
            )
            self.assertEqual(login_result["email"], result["email"])

    def test_fixed_mock_code_supports_email_and_phone_registration_then_login_without_delivery(self):
        with patch.dict(os.environ, {"AUTH_MOCK_VERIFICATION_CODE": "246810"}), patch.object(
            auth_service, "send_verification_email"
        ) as send_email, patch.object(auth_service, "smtp_email_enabled", return_value=True):
            for channel, target in (("email", "fixed@example.com"), ("phone", "+819011112222")):
                with self.subTest(channel=channel):
                    fields = {channel: target}
                    response = auth_router_module.send_register_code(
                        auth_router_module.SendRegisterCodePayload(type=channel, **fields)
                    )
                    self.assertEqual(response, {
                        "ok": True, "expiresIn": 300, "delivery": "mock", "mockCode": "246810"
                    })
                    registered = auth_router_module.register_with_code(
                        auth_router_module.RegisterWithCodePayload(
                            type=channel, code="246810", password="test-password", **fields
                        )
                    )
                    login_code = auth_router_module.send_login_code(
                        auth_router_module.SendRegisterCodePayload(type=channel, **fields)
                    )
                    self.assertEqual(login_code["mockCode"], "246810")
                    logged_in = auth_router_module.login_with_code(
                        auth_router_module.LoginWithCodePayload(type=channel, code="246810", **fields)
                    )
                    self.assertEqual(logged_in["id"], registered["id"])
                    self.assertIn("token", logged_in)
            send_email.assert_not_called()

    def test_fixed_mock_code_keeps_target_expiration_and_single_use_checks(self):
        with patch.dict(os.environ, {"AUTH_MOCK_VERIFICATION_CODE": "246810"}):
            payload = auth_router_module.LoginWithCodePayload(
                type="email", email="maya@example.com", code="246810"
            )
            with self.assertRaises(backend_main.HTTPException):
                auth_router_module.login_with_code(payload)
            auth_router_module.send_login_code(
                auth_router_module.SendRegisterCodePayload(type="email", email="maya@example.com")
            )
            for email, code in (("maya@example.com", "000000"), ("other@example.com", "246810")):
                with self.subTest(email=email, code=code), self.assertRaises(backend_main.HTTPException):
                    auth_router_module.login_with_code(
                        auth_router_module.LoginWithCodePayload(type="email", email=email, code=code)
                    )
            self.db.verification_codes[-1]["expires_at"] = datetime.now(timezone.utc) - timedelta(seconds=1)
            with self.assertRaises(backend_main.HTTPException) as expired:
                auth_router_module.login_with_code(payload)
            self.assertEqual(expired.exception.detail, "Verification code expired")
            auth_router_module.send_login_code(
                auth_router_module.SendRegisterCodePayload(type="email", email="maya@example.com")
            )
            auth_router_module.login_with_code(payload)
            with self.assertRaises(backend_main.HTTPException):
                auth_router_module.login_with_code(payload)

    def test_fixed_mock_code_is_disabled_by_default_and_does_not_override_smtp(self):
        with patch.dict(os.environ, {"AUTH_MOCK_VERIFICATION_CODE": ""}), patch.object(
            auth_service, "randbelow", return_value=654321
        ), patch.object(auth_service, "smtp_email_enabled", return_value=True), patch.object(
            auth_service, "send_verification_email"
        ) as send_email:
            response = auth_router_module.send_login_code(
                auth_router_module.SendRegisterCodePayload(type="email", email="maya@example.com")
            )
            self.assertEqual(response, {"ok": True, "expiresIn": 300, "delivery": "smtp"})
            send_email.assert_called_once_with("maya@example.com", "654321", "login")
            with self.assertRaises(backend_main.HTTPException):
                auth_router_module.login_with_code(
                    auth_router_module.LoginWithCodePayload(type="email", email="maya@example.com", code="123456")
                )

    def test_fixed_mock_code_rejects_invalid_configuration_before_issuing_code(self):
        for value in ("12345", "1234567", "abcdef", "１２３４５６"):
            with self.subTest(value=value), patch.dict(os.environ, {"AUTH_MOCK_VERIFICATION_CODE": value}):
                with self.assertRaisesRegex(RuntimeError, "six ASCII digits"):
                    auth_router_module.send_login_code(
                        auth_router_module.SendRegisterCodePayload(type="email", email="maya@example.com")
                    )
        self.assertEqual(self.db.verification_codes, [])

    def test_register_with_code_rejects_expired_verification_code(self):
        self.db.verification_codes.append(
            {
                "id": 99,
                "target": "expired@example.com",
                "type": "email",
                "code": "111111",
                "expires_at": datetime.now(timezone.utc) - timedelta(minutes=1),
                "used": False,
                "created_at": datetime.now(timezone.utc) - timedelta(minutes=2),
            }
        )

        with self.assertRaises(backend_main.HTTPException) as error:
            auth_router_module.register_with_code(
                auth_router_module.RegisterWithCodePayload(
                    type="email",
                    email="expired@example.com",
                    code="111111",
                    password="secret123",
                )
            )

        self.assertEqual(error.exception.status_code, 400)
        self.assertEqual(error.exception.detail, "Verification code expired")

    def test_send_register_code_uses_smtp_when_configured(self):
        sent_messages: list[dict[str, str]] = []
        timeouts: list[int] = []

        class FakeSMTP:
            def __init__(self, host, port, timeout):
                self.host = host
                self.port = port
                self.timeout = timeout
                timeouts.append(timeout)

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def ehlo(self):
                return None

            def starttls(self):
                return None

            def login(self, username, password):
                sent_messages.append({"username": username, "password": password})

            def send_message(self, message):
                sent_messages.append(
                    {
                        "to": message["To"],
                        "from": message["From"],
                        "subject": message["Subject"],
                        "body": message.get_content(),
                    }
                )

        with patch.dict(
            os.environ,
            {
                "SMTP_HOST": "smtp.example.com",
                "SMTP_PORT": "587",
                "SMTP_USERNAME": "noreply@example.com",
                "SMTP_PASSWORD": "secret",
                "SMTP_FROM_EMAIL": "noreply@example.com",
                "SMTP_FROM_NAME": "DigitalCloset",
                "SMTP_TIMEOUT_SECONDS": "45",
            },
            clear=False,
        ):
            with patch.object(auth_service.smtplib, "SMTP", FakeSMTP):
                result = auth_router_module.send_register_code(
                    auth_router_module.SendRegisterCodePayload(type="email", email="newuser@example.com")
                )

        self.assertEqual(result, {"ok": True, "expiresIn": 300, "delivery": "smtp"})
        self.assertEqual(self.db.verification_codes[-1]["code"], "123456")
        self.assertEqual(timeouts, [45])
        self.assertEqual(sent_messages[0], {"username": "noreply@example.com", "password": "secret"})
        self.assertEqual(sent_messages[1]["to"], "newuser@example.com")
        self.assertIn("123456", sent_messages[1]["body"])

    def test_send_register_code_returns_error_when_smtp_send_fails(self):
        class BrokenSMTP:
            def __init__(self, host, port, timeout):
                pass

            def __enter__(self):
                return self

            def __exit__(self, exc_type, exc, tb):
                return False

            def ehlo(self):
                return None

            def starttls(self):
                return None

            def login(self, username, password):
                return None

            def send_message(self, message):
                raise RuntimeError("smtp send failed")

        with patch.dict(
            os.environ,
            {
                "SMTP_HOST": "smtp.example.com",
                "SMTP_PORT": "587",
                "SMTP_USERNAME": "noreply@example.com",
                "SMTP_PASSWORD": "secret",
                "SMTP_FROM_EMAIL": "noreply@example.com",
            },
            clear=False,
        ):
            with patch.object(auth_service.smtplib, "SMTP", BrokenSMTP):
                with self.assertRaises(backend_main.HTTPException) as error:
                    auth_router_module.send_register_code(
                        auth_router_module.SendRegisterCodePayload(type="email", email="newuser@example.com")
                    )

        self.assertEqual(error.exception.status_code, 502)
        self.assertEqual(error.exception.detail, "Unable to send verification email")

    def test_send_register_code_reports_smtp_connect_failures(self):
        class BrokenSMTP:
            def __init__(self, host, port, timeout):
                raise TimeoutError("timed out")

        with patch.dict(
            os.environ,
            {
                "SMTP_HOST": "smtp.example.com",
                "SMTP_PORT": "587",
                "SMTP_USERNAME": "noreply@example.com",
                "SMTP_PASSWORD": "secret",
                "SMTP_FROM_EMAIL": "noreply@example.com",
            },
            clear=False,
        ):
            with patch.object(auth_service.smtplib, "SMTP", BrokenSMTP):
                with self.assertRaises(backend_main.HTTPException) as error:
                    auth_router_module.send_register_code(
                        auth_router_module.SendRegisterCodePayload(type="email", email="newuser@example.com")
                    )

        self.assertEqual(error.exception.status_code, 502)
        self.assertEqual(error.exception.detail, "Unable to send verification email")

    def test_legacy_password_upgrades_only_on_success(self):
        from secrets import token_urlsafe
        user = self.db.users_by_email["maya@example.com"]
        password = token_urlsafe()
        user["password"] = password
        with self.assertRaises(auth_service.HTTPException) as error:
            auth_service.login_user(None, user["email"], token_urlsafe())
        self.assertEqual(error.exception.status_code, 401)
        self.assertTrue(user["password"] == password)
        auth_service.login_user(None, user["email"], password)
        self.assertFalse(user["password"] == password)
        self.assertTrue(auth_service.verify_password(password, user["password"]))
        self.assertFalse(auth_service.verify_password(user["password"], user["password"]))

    def test_registration_salts_each_password(self):
        from secrets import token_urlsafe
        password = token_urlsafe()
        stored = []
        for email in ("one@example.invalid", "two@example.invalid"):
            auth_service.register_user(None, None, email, password)
            stored.append(self.db.users_by_email[email]["password"])
        self.assertFalse(stored[0] == stored[1])
        for digest in stored:
            self.assertTrue(auth_service.verify_password(password, digest))
            self.assertFalse(auth_service.verify_password(token_urlsafe(), digest))

    def test_login_verification_code_flow_supports_email_and_phone_without_changing_password_login(self):
        with self.subTest("email login with verification code"):
            send_response = auth_router_module.send_login_code(
                auth_router_module.SendRegisterCodePayload(type="email", email="maya@example.com")
            )
            self.assertEqual(send_response, {"ok": True, "expiresIn": 300, "delivery": "log"})

            result = auth_router_module.login_with_code(
                auth_router_module.LoginWithCodePayload(
                    type="email",
                    email="maya@example.com",
                    code="123456",
                )
            )

            self.assertEqual(result["email"], "maya@example.com")
            self.assertIn("token", result)

        with self.subTest("phone login with verification code"):
            self.db.users_by_email["maya@example.com"]["phone"] = "+819099988877"

            send_response = auth_router_module.send_login_code(
                auth_router_module.SendRegisterCodePayload(type="phone", phone="+81 90-9998-8877")
            )
            self.assertEqual(send_response, {"ok": True, "expiresIn": 300, "delivery": "mock"})

            result = auth_router_module.login_with_code(
                auth_router_module.LoginWithCodePayload(
                    type="phone",
                    phone="+81 90-9998-8877",
                    code="123456",
                )
            )

            self.assertEqual(result["email"], "maya@example.com")
            self.assertIn("token", result)

        with self.subTest("password login remains available"):
            result = auth_router_module.login(
                auth_router_module.AuthPayload(email="maya@example.com", password="password123")
            )
            self.assertEqual(result["email"], "maya@example.com")


class PerformanceRegressionTests(unittest.TestCase):
    def test_bootstrap_keeps_large_avatar_out_of_json_and_batches_outfits(self):
        import json
        from app.services import bootstrap_service
        from app.services.avatar_service import avatar_reference

        user = {"id": 1, "username": "Maya", "email": "maya@example.com", "avatar_url": "data:image/png;base64," + "A" * 3_000_000}
        queries = []

        def read(_connection, query, params=()):
            queries.append(query)
            if "SELECT * FROM outfits" in query:
                return [{"id": f"outfit-{i}", "name": f"Outfit {i}", "created_date": "2026-12-07"} for i in range(9)]
            if "JOIN outfits" in query:
                return [{"outfit_id": "outfit-0", "item_id": "shirt"}, {"outfit_id": "outfit-0", "item_id": "jeans"}, {"outfit_id": "outfit-8", "item_id": "jacket"}]
            return []

        with patch.object(bootstrap_service, "fetch_all", side_effect=read), patch.object(bootstrap_service, "fetch_one", return_value={"language": "en"}):
            result = bootstrap_service.fetch_bootstrap(None, user)
        self.assertLess(len(json.dumps(result)), 4000)
        self.assertEqual(result["profile"]["avatarUrl"], avatar_reference(user))
        self.assertEqual(len(result["outfits"]), 9)
        self.assertEqual(result["outfits"][0]["itemIds"], ["shirt", "jeans"])
        self.assertEqual(result["outfits"][8]["itemIds"], ["jacket"])
        self.assertEqual(sum("outfit_items" in query for query in queries), 1)

    def test_avatar_reference_preserves_external_urls_and_login_uses_reference(self):
        from app.services.avatar_service import avatar_reference
        user = {"id": 7, "username": "Maya", "email": "maya@example.com", "avatar_url": "https://example.com/avatar.jpg"}
        self.assertEqual(avatar_reference(user), user["avatar_url"])
        user["avatar_url"] = "data:image/png;base64,aGVsbG8="
        with patch.object(auth_service, "execute"):
            self.assertEqual(auth_service.build_auth_response(object(), user)["avatarUrl"], avatar_reference(user))
        self.assertNotIn("base64", profile_service.serialize_profile_user(user)["avatarUrl"])
        user["avatar_url"] = None
        self.assertIsNone(avatar_reference(user))

    def test_avatar_image_is_cached_and_wrong_version_is_rejected(self):
        from app.services.avatar_service import avatar_reference
        avatar = "data:image/png;base64,aGVsbG8="
        version = avatar_reference({"id": 1, "avatar_url": avatar}).rsplit("/", 1)[1]

        @contextmanager
        def connection():
            yield object()

        def read(_connection, query, params):
            return {"avatar_url": avatar} if params == (1, version) else None

        with patch.object(profile_router_module, "get_db", connection), patch.object(profile_router_module, "fetch_one", side_effect=read), patch.object(auth_service, "require_user", return_value={"id": 1}):
            response = profile_router_module.get_profile_avatar(1, version, None, "Bearer test")
            self.assertEqual(response.body, b"hello")
            self.assertEqual(response.media_type, "image/png")
            self.assertEqual(response.headers["cache-control"], "private, no-store")
            cached = profile_router_module.get_profile_avatar(1, version, response.headers["etag"], "Bearer test")
            self.assertEqual(cached.status_code, 304)
            self.assertEqual(cached.body, b"")
            for invalid in ["wrong", "0" * 32]:
                with self.assertRaises(backend_main.HTTPException) as error:
                    profile_router_module.get_profile_avatar(1, invalid, None, "Bearer test")
                self.assertEqual(error.exception.status_code, 404)
            with patch.object(profile_router_module, "fetch_one", return_value={"avatar_url": "data:image/svg+xml;base64,aGVsbG8="}):
                with self.assertRaises(backend_main.HTTPException):
                    profile_router_module.get_profile_avatar(1, version, None, "Bearer test")


class AuthenticationTargetValidationTests(unittest.TestCase):
    def test_japanese_mobile_numbers_and_email_addresses(self):
        for phone, expected in (("07023254683", "+817023254683"), ("080-1234-5678", "+818012345678"), ("+81 90-1234-5678", "+819012345678"), ("0081-90-1234-5678", "+819012345678")):
            self.assertEqual(auth_service.resolve_verification_target("phone", None, phone)[0], expected)
        for phone in ("0702325468", "0312345678", "+8613812345678", "070/2325/4683"):
            with self.subTest(phone=phone), self.assertRaises(backend_main.HTTPException):
                auth_service.resolve_verification_target("phone", None, phone)
        self.assertEqual(auth_service.resolve_verification_target("email", " User@example.co.jp ", None)[0], "user@example.co.jp")
        for email in ("user", "user@", "user@example", "a b@example.com"):
            with self.subTest(email=email), self.assertRaises(backend_main.HTTPException):
                auth_service.resolve_verification_target("email", email, None)


class LightweightDataTests(unittest.TestCase):
    def test_disabled_language_is_not_written_or_returned(self):
        from app.services import bootstrap_service
        with patch.object(settings_service, "execute") as write:
            with self.assertRaises(settings_service.HTTPException) as error:
                settings_service.update_language(object(), 4, "th")
            self.assertEqual(error.exception.status_code, 400)
            write.assert_not_called()
        counts = {"total_items": 0, "listings": 0, "favorites": 0, "language": "th"}
        user = {"id": 4, "username": "Demo", "email": "demo@example.invalid", "avatar_url": None}
        with patch.object(bootstrap_service, "fetch_one", return_value=counts):
            self.assertEqual(bootstrap_service.fetch_profile_summary(object(), user)["settings"]["language"], "en")

    @unittest.skipUnless(importlib.util.find_spec("PIL"), "Pillow not installed")
    def test_thumbnail_is_resized_and_original_route_keeps_full_resolution(self):
        from io import BytesIO
        from PIL import Image
        from app.services import image_service
        original = BytesIO()
        Image.new("RGB", (1200, 800), "red").save(original, format="JPEG")
        value = "data:image/jpeg;base64," + __import__("base64").b64encode(original.getvalue()).decode()
        with patch.object(image_service, "fetch_one", return_value={"image": value}):
            thumbnail = image_service.stored_image(object(), "closet", "item1", "a" * 32, 4, True)
            full = image_service.stored_image(object(), "closet", "item1", "a" * 32, 4, False)
        with Image.open(BytesIO(thumbnail.body)) as resized:
            self.assertLessEqual(max(resized.size), 320)
        self.assertEqual(full.body, original.getvalue())

    def test_private_data_responses_disable_http_caching(self):
        import asyncio
        request = types.SimpleNamespace(url=types.SimpleNamespace(path="/api/data/summary"))
        response = types.SimpleNamespace(headers={})
        async def next_handler(_request):
            return response
        result = asyncio.run(backend_main.prevent_private_data_caching(request, next_handler))
        self.assertEqual(result.headers["Cache-Control"], "private, no-store")

    def test_new_data_route_requires_account(self):
        from app.routers import data as data_router
        @contextmanager
        def fake_db():
            yield object()
        with patch.object(data_router, "get_db", fake_db), \
             patch.object(data_router, "require_user", side_effect=backend_main.HTTPException(status_code=401, detail="User not found")):
            with self.assertRaises(backend_main.HTTPException) as error:
                data_router.summary("other@example.com")
        self.assertEqual(error.exception.status_code, 401)

    def test_summary_does_not_read_list_rows_or_images(self):
        from app.services import bootstrap_service
        user = {"id": 4, "username": "Demo", "email": "demo@example.com", "avatar_url": None}
        counts = {"total_items": 8, "listings": 2, "favorites": 3, "language": "ja"}
        with patch.object(bootstrap_service, "fetch_one", return_value=counts) as fetch_one_mock, \
             patch.object(bootstrap_service, "fetch_all") as fetch_all_mock:
            result = bootstrap_service.fetch_profile_summary(object(), user)
        self.assertEqual(result["items"], [])
        self.assertEqual(result["profile"]["totalItems"], 8)
        self.assertEqual(result["settings"]["language"], "ja")
        fetch_all_mock.assert_not_called()
        self.assertEqual(fetch_one_mock.call_count, 1)
        self.assertNotIn("image", fetch_one_mock.call_args.args[1].lower())

    def test_closet_page_is_scoped_bounded_and_references_image(self):
        from app.services import bootstrap_service
        row = {"id": "item1", "name": "Coat", "category": "Outerwear", "color": "Black", "brand": None,
               "image": "/api/items/item1/image/" + "a" * 32, "price": 10, "currency": "JPY", "is_favorite": False,
               "season": "Winter", "purchase_date": "", "wear_count": 0, "score": None}
        with patch.object(bootstrap_service, "fetch_all", return_value=[row]) as fetch_all_mock:
            result = bootstrap_service.fetch_closet_page(object(), 4, 1, 0)
        self.assertEqual(result["items"][0]["image"], row["image"])
        self.assertFalse(result["hasMore"])
        self.assertEqual(fetch_all_mock.call_args.args[2], (4, 2, 0))
        self.assertIn("user_id = %s", fetch_all_mock.call_args.args[1])

    def test_private_image_lookup_checks_owner(self):
        from app.services import image_service
        with patch.object(image_service, "fetch_one", return_value=None) as fetch_one_mock:
            with self.assertRaises(backend_main.HTTPException):
                image_service.stored_image(object(), "closet", "item1", "a" * 32, 4)
        self.assertEqual(fetch_one_mock.call_args.args[2], ("item1", 4, "a" * 32))
        self.assertIn("user_id = %s", fetch_one_mock.call_args.args[1])

    def test_private_image_response_is_not_shared_cached(self):
        from app.services import image_service
        with patch.object(image_service, "fetch_one", return_value={"image": "data:image/jpeg;base64,YWJj"}):
            response = image_service.stored_image(object(), "closet", "item1", "a" * 32, 4)
        self.assertEqual(response.body, b"abc")
        self.assertEqual(response.headers["cache-control"], "private, no-store")

    def test_editing_item_metadata_keeps_the_original_image_behind_its_reference(self):
        from hashlib import md5
        image = "data:image/jpeg;base64,YWJj"
        current = {"id": "item1", "name": "Coat", "category": "Outerwear", "color": "Black", "brand": None,
                   "image": image, "price": 10, "currency": "JPY", "is_favorite": False,
                   "season": "Winter", "purchase_date": "", "wear_count": 0, "score": None}
        reference = f"/api/items/item1/image/{md5(image.encode()).hexdigest()}"
        payload = types.SimpleNamespace(name="Jacket", category="Outerwear", color="Black", image=reference,
                                        price=10, currency="JPY", season="Winter", purchase_date="", wear_count=0)
        with patch.object(item_service, "fetch_one", return_value=current), patch.object(item_service, "execute") as execute_mock:
            item_service.update_item(object(), 4, "item1", payload)
        self.assertEqual(execute_mock.call_args_list[0].args[2][3], image)


class SessionSecurityTests(unittest.TestCase):
    def test_missing_or_forged_identity_never_reaches_database(self):
        with patch.object(auth_service, "fetch_one") as read:
            for header in (None, "maya@example.com", "Bearer ", "Basic abc"):
                with self.assertRaises(backend_main.HTTPException) as error:
                    auth_service.require_user(object(), header)
                self.assertEqual(error.exception.status_code, 401)
        read.assert_not_called()

    def test_token_digest_and_expiry_are_checked(self):
        from hashlib import sha256
        with patch.object(auth_service, "fetch_one", return_value={"id": 2, "email": "second@example.test"}) as read:
            user = auth_service.require_user(object(), "Bearer opaque-session")
        self.assertEqual(user["id"], 2)
        query, params = read.call_args.args[1:]
        self.assertIn("auth_sessions", query)
        self.assertIn("expires_at > %s", query)
        self.assertEqual(params[0], sha256(b"opaque-session").hexdigest())

        with patch.object(auth_service, "fetch_one", return_value=None):
            with self.assertRaises(backend_main.HTTPException) as error:
                auth_service.require_user(object(), "Bearer expired-session")
            self.assertEqual(error.exception.status_code, 401)

    def test_logout_revokes_only_the_presented_session(self):
        from hashlib import sha256
        with patch.object(auth_service, "fetch_one", return_value={"id": 2}), patch.object(auth_service, "execute") as write:
            auth_service.revoke_session(object(), "Bearer opaque-session")
        self.assertEqual(write.call_args.args[2], (sha256(b"opaque-session").hexdigest(),))
        self.assertIn("DELETE FROM auth_sessions", write.call_args.args[1])

    def test_item_detail_is_scoped_to_verified_owner(self):
        with patch.object(item_service, "fetch_one", return_value=None) as read:
            with self.assertRaises(backend_main.HTTPException) as error:
                item_service.get_item_by_id(object(), 2, "private-item")
        self.assertEqual(error.exception.status_code, 404)
        self.assertEqual(read.call_args.args[2], ("private-item", 2))
        self.assertIn("user_id = %s", read.call_args.args[1])

    def test_outfit_cannot_attach_another_users_item(self):
        with patch.object(outfit_service, "fetch_one", return_value={"owned_count": 0}), patch.object(outfit_service, "execute") as write:
            with self.assertRaises(backend_main.HTTPException) as error:
                outfit_service.create_outfit(object(), 2, "Private", ["other-users-item"])
        self.assertEqual(error.exception.status_code, 404)
        write.assert_not_called()

    def test_cross_user_avatar_is_denied_before_image_read(self):
        @contextmanager
        def connection():
            yield object()
        with patch.object(profile_router_module, "get_db", connection), patch.object(auth_service, "require_user", return_value={"id": 2}), patch.object(profile_router_module, "fetch_one") as read:
            with self.assertRaises(backend_main.HTTPException) as error:
                profile_router_module.get_profile_avatar(1, "a" * 32, None, "Bearer session")
        self.assertEqual(error.exception.status_code, 404)
        read.assert_not_called()

class StartupSecurityTests(unittest.TestCase):
    def test_bootstrap_is_schema_only_even_on_restart(self):
        from app import init_db
        with patch.object(init_db, "get_db"), patch.object(init_db, "execute") as run:
            init_db.init_db()
            init_db.init_db()
        self.assertTrue(run.called)
        for call in run.call_args_list:
            self.assertIn(call.args[1].strip().split()[0].upper(), {"CREATE", "ALTER"})

    def test_membership_exposes_only_read_access(self):
        from app.routers.membership import router
        self.assertEqual({(r.path, method) for r in router.routes for method in r.methods},
                         {("/api/membership/me", "GET")})
