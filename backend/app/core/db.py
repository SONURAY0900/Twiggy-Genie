from functools import cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Connection, text

from app.database.connection import build_engine

engine = cache(build_engine)


def transaction():
    with engine().begin() as conn:
        yield conn


DB = Annotated[Connection, Depends(transaction, scope="function")]


def query(db, sql, **params):
    return db.execute(text(sql), params).mappings()
