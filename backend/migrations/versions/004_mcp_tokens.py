"""Keep one revocable MCP credential digest per account."""

from alembic import op

revision = "004_mcp_tokens"
down_revision = "003_addresses"


def upgrade():
    op.execute("""CREATE TABLE twiggy.mcp_tokens (
      user_id uuid PRIMARY KEY REFERENCES twiggy.users ON DELETE CASCADE,
      id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
      digest bytea NOT NULL UNIQUE,
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL
    )""")
    op.execute("ALTER TABLE twiggy.mcp_tokens ENABLE ROW LEVEL SECURITY")


def downgrade():
    op.drop_table("mcp_tokens", schema="twiggy")
