"""Save delivery pins and preserve the existing active profile address."""

from alembic import op

revision = "003_addresses"
down_revision = "002_limits"


def upgrade():
    op.execute("""CREATE TABLE twiggy.addresses (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES twiggy.users ON DELETE CASCADE,
        city text NOT NULL, address text NOT NULL,
        lat double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
        lng double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(user_id,city,address,lat,lng)
    )""")
    op.execute("ALTER TABLE twiggy.addresses ENABLE ROW LEVEL SECURITY")
    op.execute("""INSERT INTO twiggy.addresses(user_id,city,address,lat,lng)
        SELECT user_id,city,address,lat,lng FROM twiggy.profiles
        WHERE address IS NOT NULL AND lat IS NOT NULL AND lng IS NOT NULL""")


def downgrade():
    op.drop_table("addresses", schema="twiggy")
