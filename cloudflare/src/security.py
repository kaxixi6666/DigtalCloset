"""Password hashing via the Workers Web Crypto PBKDF2 implementation."""
from __future__ import annotations

import base64
from hmac import compare_digest

from js import Object, TextEncoder, Uint8Array, crypto
from pyodide.ffi import to_js

# Production Workers rejects PBKDF2 above 100,000 iterations (local workerd does not).
ITERATIONS = 100_000
ALGORITHM = "PBKDF2-SHA256"


def js_object(value: dict):
    return to_js(value, dict_converter=Object.fromEntries)


async def derive(password: str, salt: bytes, iterations: int) -> bytes:
    key = await crypto.subtle.importKey(
        "raw", TextEncoder.new().encode(password), "PBKDF2", False, to_js(["deriveBits"])
    )
    bits = await crypto.subtle.deriveBits(
        js_object({"name": "PBKDF2", "salt": Uint8Array.new(salt),
                   "iterations": iterations, "hash": "SHA-256"}),
        key, 256,
    )
    return bytes(Uint8Array.new(bits).to_py())


async def hash_password(password: str) -> str:
    salt_array = crypto.getRandomValues(Uint8Array.new(16))
    salt = bytes(salt_array.to_py())
    digest = await derive(password, salt, ITERATIONS)
    return f"{ALGORITHM}${ITERATIONS}${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"


async def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iteration_text, salt_text, digest_text = stored.split("$")
        iterations = int(iteration_text)
        if algorithm != ALGORITHM or not 100_000 <= iterations <= 1_000_000:
            return False
        salt = base64.b64decode(salt_text, validate=True)
        digest = base64.b64decode(digest_text, validate=True)
        if len(salt) != 16 or len(digest) != 32:
            return False
    except (ValueError, TypeError):
        return False
    candidate = await derive(password, salt, iterations)
    return compare_digest(candidate, digest)
