"""Track Groq request usage per merchant workspace."""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0005_groq_request_budget"
down_revision: Union[str, Sequence[str], None] = "0004_workspace_integrity"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "model_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("operation", sa.String(length=40), nullable=False, server_default="buyer_context"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_model_requests_user_id", "model_requests", ["user_id"], unique=False)
    op.create_index("ix_model_requests_created_at", "model_requests", ["created_at"], unique=False)
    op.create_index("ix_model_requests_user_created", "model_requests", ["user_id", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_model_requests_user_created", table_name="model_requests")
    op.drop_index("ix_model_requests_created_at", table_name="model_requests")
    op.drop_index("ix_model_requests_user_id", table_name="model_requests")
    op.drop_table("model_requests")
