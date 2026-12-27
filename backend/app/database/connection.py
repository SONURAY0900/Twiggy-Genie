import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url


def build_engine():
    load_dotenv()
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError("Set DATABASE_URL in backend/.env first")
    db = make_url(url).set(drivername="postgresql+psycopg")
    # On Windows, Psycopg can fall back to its Python driver when the
    # optional binary extension is unavailable. It needs libpq on PATH.
    if os.name == "nt":
        native = (
            Path(__file__).resolve().parents[2]
            / ".venv/pg/node_modules/@embedded-postgres/windows-x64/native/bin"
        )
        paths = os.environ.get("PATH", "").split(os.pathsep)
        if (native / "libpq.dll").is_file() and str(native) not in paths:
            os.environ["PATH"] = os.pathsep.join([*paths, str(native)])
    # libpq applies its timeout separately to each resolved pooler address.
    return create_engine(
        db,
        pool_pre_ping=True,
        pool_recycle=300,
        pool_timeout=5,
        connect_args={"connect_timeout": 3},
    )


if __name__ == "__main__":
    with build_engine().connect() as connection:
        print("Database connected:", connection.scalar(text("SELECT 1")) == 1)
