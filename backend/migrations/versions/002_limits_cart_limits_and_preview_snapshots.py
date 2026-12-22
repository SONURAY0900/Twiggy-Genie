"""cart limits and preview snapshots

Revision ID: 002_limits
Revises: 001_core
Create Date: 2026-12-22 19:49:09.724916

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "002_limits"
down_revision: str | Sequence[str] | None = "001_core"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("carts", sa.Column("max_total_paise", sa.Integer), schema="twiggy")
    op.create_check_constraint(
        "positive_limit", "carts", "max_total_paise > 0", schema="twiggy"
    )
    op.add_column(
        "order_confirmations", sa.Column("preview_snapshot", sa.JSON), schema="twiggy"
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("order_confirmations", "preview_snapshot", schema="twiggy")
    op.drop_column("carts", "max_total_paise", schema="twiggy")
