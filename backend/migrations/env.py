from alembic import context

from app.database.connection import build_engine

with build_engine().begin() as connection:
    connection.exec_driver_sql("CREATE SCHEMA IF NOT EXISTS twiggy")
    connection.exec_driver_sql("REVOKE ALL ON SCHEMA twiggy FROM PUBLIC")
    context.configure(connection=connection, version_table_schema="twiggy")
    with context.begin_transaction():
        context.run_migrations()
