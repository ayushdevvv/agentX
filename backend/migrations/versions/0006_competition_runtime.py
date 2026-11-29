"""Persist official competition evaluations and JSON protocol sessions."""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0006_competition_runtime"
down_revision: Union[str, Sequence[str], None] = "0005_groq_request_budget"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "competition_runs",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("kind", sa.String(length=32), nullable=False),
        sa.Column("seed", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("negotiation_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("summary", sa.JSON(), nullable=False),
        sa.Column("baseline_summary", sa.JSON(), nullable=False),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("transcripts", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_competition_runs_user_id", "competition_runs", ["user_id"], unique=False)
    op.create_index("ix_competition_runs_kind", "competition_runs", ["kind"], unique=False)
    op.create_index("ix_competition_runs_created_at", "competition_runs", ["created_at"], unique=False)
    op.create_index("ix_competition_runs_user_kind_created", "competition_runs", ["user_id", "kind", "created_at"], unique=False)

    op.create_table(
        "competition_sessions",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="active"),
        sa.Column("state", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_competition_sessions_user_id", "competition_sessions", ["user_id"], unique=False)
    op.create_index("ix_competition_sessions_status", "competition_sessions", ["status"], unique=False)
    op.create_index("ix_competition_sessions_updated_at", "competition_sessions", ["updated_at"], unique=False)
    op.create_index("ix_competition_sessions_user_updated", "competition_sessions", ["user_id", "updated_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_competition_sessions_user_updated", table_name="competition_sessions")
    op.drop_index("ix_competition_sessions_updated_at", table_name="competition_sessions")
    op.drop_index("ix_competition_sessions_status", table_name="competition_sessions")
    op.drop_index("ix_competition_sessions_user_id", table_name="competition_sessions")
    op.drop_table("competition_sessions")
    op.drop_index("ix_competition_runs_user_kind_created", table_name="competition_runs")
    op.drop_index("ix_competition_runs_created_at", table_name="competition_runs")
    op.drop_index("ix_competition_runs_kind", table_name="competition_runs")
    op.drop_index("ix_competition_runs_user_id", table_name="competition_runs")
    op.drop_table("competition_runs")
