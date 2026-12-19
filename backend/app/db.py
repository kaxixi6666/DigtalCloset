from __future__ import annotations

import os
from contextlib import contextmanager
from functools import lru_cache
from typing import Any, Iterator

from psycopg import Connection
from psycopg.rows import dict_row


DATABASE_URL = os.getenv("DATABASE_URL")


@lru_cache(maxsize=1)
def get_pool():
    """Share a bounded pool across request threads without opening it on import."""
    if not DATABASE_URL:
        raise RuntimeError("DATABASE_URL must be configured")
    from psycopg_pool import ConnectionPool

    return ConnectionPool(
        DATABASE_URL, min_size=1, max_size=4, open=True, timeout=15,
        kwargs={"row_factory": dict_row, "connect_timeout": 10, "prepare_threshold": None},
        check=ConnectionPool.check_connection,
    )


def close_pool() -> None:
    if get_pool.cache_info().currsize:
        get_pool().close()
        get_pool.cache_clear()


@contextmanager
def get_db() -> Iterator[Connection[Any]]:
    """Commit or roll back, then return the connection to the pool."""
    with get_pool().connection() as connection:
        yield connection


def fetch_one(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
    """Run a query and return the first row as a dictionary, if one exists."""
    with connection.cursor() as cursor:
        cursor.execute(query, params)
        return cursor.fetchone()


def fetch_all(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    """Run a query and return all rows as dictionaries."""
    with connection.cursor() as cursor:
        cursor.execute(query, params)
        rows = cursor.fetchall()
    return list(rows)


def execute(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> None:
    """Run a write statement without returning rows."""
    with connection.cursor() as cursor:
        cursor.execute(query, params)


def scalar(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> Any:
    """Run a query and return the first column from the first row."""
    row = fetch_one(connection, query, params)
    return None if row is None else next(iter(row.values()))
