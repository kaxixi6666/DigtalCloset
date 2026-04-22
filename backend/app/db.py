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
    """Yield a PostgreSQL connection that commits on success and rolls back on failure."""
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
