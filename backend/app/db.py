from __future__ import annotations

import os
from contextlib import contextmanager
from typing import Any, Iterator

from psycopg import Connection, connect
from psycopg.rows import dict_row


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus",
)


@contextmanager
def get_db() -> Iterator[Connection[Any]]:
    connection = connect(DATABASE_URL, row_factory=dict_row)
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def fetch_one(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
    with connection.cursor() as cursor:
        cursor.execute(query, params)
        return cursor.fetchone()


def fetch_all(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    with connection.cursor() as cursor:
        cursor.execute(query, params)
        rows = cursor.fetchall()
    return list(rows)


def execute(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> None:
    with connection.cursor() as cursor:
        cursor.execute(query, params)


def scalar(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> Any:
    row = fetch_one(connection, query, params)
    return None if row is None else next(iter(row.values()))
