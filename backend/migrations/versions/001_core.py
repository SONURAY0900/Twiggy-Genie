"""Initial private Twiggy schema."""

from pathlib import Path

from alembic import op

revision = "001_core"
down_revision = None


def upgrade():
    op.get_bind().exec_driver_sql(Path(__file__).with_suffix(".sql").read_text())


def downgrade():
    for table in (
        "messages",
        "conversations",
        "order_status_history",
        "order_items",
        "orders",
        "order_confirmations",
        "cart_items",
        "carts",
        "profiles",
        "users",
        "dishes",
        "restaurants",
    ):
        op.drop_table(table, schema="twiggy")
