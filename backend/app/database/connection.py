import os

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url


def build_engine():
    load_dotenv()
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("Set DATABASE_URL in backend/.env first")
    db = make_url(url).set(drivername="postgresql+psycopg")
    return create_engine(db, pool_pre_ping=True, connect_args={"connect_timeout": 10})


if __name__ == "__main__":
    with build_engine().connect() as connection:
        print("Database connected:", connection.scalar(text("SELECT 1")) == 1)
