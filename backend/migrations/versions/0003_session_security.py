"""Add session versioning and persistent authentication throttling."""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0003_session_security"
down_revision: Union[str, Sequence[str], None] = "0002_workspace_accounts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("session_version", sa.Integer(), nullable=False, server_default="0"))

    op.create_table(
        "auth_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("key_hash", sa.String(length=64), nullable=False),
        sa.Column("attempted_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_auth_attempts_key_hash", "auth_attempts", ["key_hash"], unique=False)
    op.create_index("ix_auth_attempts_attempted_at", "auth_attempts", ["attempted_at"], unique=False)
    op.create_index("ix_auth_attempts_key_time", "auth_attempts", ["key_hash", "attempted_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_auth_attempts_key_time", table_name="auth_attempts")
    op.drop_index("ix_auth_attempts_attempted_at", table_name="auth_attempts")
    op.drop_index("ix_auth_attempts_key_hash", table_name="auth_attempts")
    op.drop_table("auth_attempts")
    with op.batch_alter_table("users") as batch:
        batch.drop_column("session_version")
