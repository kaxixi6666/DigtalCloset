"""Serve stored item images separately from list JSON."""
from __future__ import annotations

import base64
import binascii
from io import BytesIO
from typing import Any

from fastapi import HTTPException
from starlette.responses import Response
from psycopg import Connection

from app.db import fetch_one


def stored_image(connection: Connection[Any], kind: str, image_id: str, version: str, user_id: int, thumbnail: bool = False) -> Response:
    if len(version) != 32 or any(char not in "0123456789abcdef" for char in version):
        raise HTTPException(status_code=404, detail="Image not found")
    if kind == "closet":
        query = "SELECT image FROM closet_items WHERE id = %s AND user_id = %s AND md5(image) = %s"
        params: tuple[Any, ...] = (image_id, user_id, version)
    else:
        query = "SELECT image FROM marketplace_listings WHERE id = %s AND user_id IS NOT NULL AND md5(image) = %s"
        params = (image_id, version)
    row = fetch_one(connection, query, params)
    if not row:
        raise HTTPException(status_code=404, detail="Image not found")
    try:
        metadata, encoded = row["image"].split(",", 1)
        media_type = metadata.removeprefix("data:").removesuffix(";base64")
        if not metadata.endswith(";base64") or media_type not in {"image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"}:
            raise ValueError("Unsupported image")
        content = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(status_code=404, detail="Image not found") from None
    if thumbnail:
        from PIL import Image, ImageOps, UnidentifiedImageError

        try:
            with Image.open(BytesIO(content)) as original:
                image = ImageOps.exif_transpose(original)
                image.thumbnail((320, 320))
                output = BytesIO()
                if image.mode in {"RGBA", "LA", "P"}:
                    image.save(output, format="PNG", optimize=True)
                    thumbnail_media_type = "image/png"
                else:
                    image.convert("RGB").save(output, format="JPEG", quality=75, optimize=True)
                    thumbnail_media_type = "image/jpeg"
                if output.tell() < len(content):
                    content = output.getvalue()
                    media_type = thumbnail_media_type
        except (OSError, ValueError, UnidentifiedImageError):
            # Existing data may contain unsupported image bytes; keep the original view usable.
            pass
    return Response(content=content, media_type=media_type, headers={"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"})
