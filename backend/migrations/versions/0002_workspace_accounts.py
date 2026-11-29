"""Add merchant accounts and workspace isolation.

Revision ID: 0002_workspace_accounts
Revises: 0001_initial_schema
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_workspace_accounts"
down_revision: Union[str, Sequence[str], None] = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("display_name", sa.String(length=100), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    for table in ("products", "category_policies", "negotiations", "audit_events"):
        with op.batch_alter_table(table) as batch:
            batch.add_column(sa.Column("user_id", sa.Integer(), nullable=True))
            batch.create_foreign_key(f"fk_{table}_user_id_users", "users", ["user_id"], ["id"], ondelete="CASCADE")
            batch.create_index(f"ix_{table}_user_id", ["user_id"], unique=False)

    # Merchant SKUs are unique within a workspace, not globally across all merchants.
    op.drop_index("ix_products_sku", table_name="products")
    op.create_index("ix_products_sku", "products", ["sku"], unique=False)
    op.create_index("uq_products_user_sku", "products", ["user_id", "sku"], unique=True)

    # The initial schema used global category uniqueness; replace it with tenant-scoped uniqueness.
    with op.batch_alter_table("category_policies") as batch:
        batch.drop_constraint("uq_policy_category", type_="unique")
        batch.create_unique_constraint("uq_policy_user_category", ["user_id", "category"])


def downgrade() -> None:
    with op.batch_alter_table("category_policies") as batch:
        batch.drop_constraint("uq_policy_user_category", type_="unique")
        batch.create_unique_constraint("uq_policy_category", ["category"])
    op.drop_index("uq_products_user_sku", table_name="products")
    op.drop_index("ix_products_sku", table_name="products")
    op.create_index("ix_products_sku", "products", ["sku"], unique=True)
    for table in ("audit_events", "negotiations", "category_policies", "products"):
        with op.batch_alter_table(table) as batch:
            batch.drop_index(f"ix_{table}_user_id")
            batch.drop_constraint(f"fk_{table}_user_id_users", type_="foreignkey")
            batch.drop_column("user_id")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
