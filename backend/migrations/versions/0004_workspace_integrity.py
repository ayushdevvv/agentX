"""Make merchant data tenant-owned and align product uniqueness constraints."""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0004_workspace_integrity"
down_revision: Union[str, Sequence[str], None] = "0003_session_security"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Earlier local builds could contain unowned catalogue fixtures. They are not
    # attached to any merchant account and must not survive into production data.
    op.execute(sa.text("DELETE FROM audit_events WHERE user_id IS NULL"))
    op.execute(sa.text("DELETE FROM negotiations WHERE user_id IS NULL"))
    op.execute(sa.text("DELETE FROM category_policies WHERE user_id IS NULL"))
    op.execute(sa.text("DELETE FROM products WHERE user_id IS NULL"))

    with op.batch_alter_table("products") as batch:
        batch.drop_index("uq_products_user_sku")
        batch.create_unique_constraint("uq_products_user_sku", ["user_id", "sku"])
        batch.alter_column("user_id", existing_type=sa.Integer(), nullable=False)

    for table in ("category_policies", "negotiations", "audit_events"):
        with op.batch_alter_table(table) as batch:
            batch.alter_column("user_id", existing_type=sa.Integer(), nullable=False)


def downgrade() -> None:
    for table in ("audit_events", "negotiations", "category_policies"):
        with op.batch_alter_table(table) as batch:
            batch.alter_column("user_id", existing_type=sa.Integer(), nullable=True)
    with op.batch_alter_table("products") as batch:
        batch.drop_constraint("uq_products_user_sku", type_="unique")
        batch.create_index("uq_products_user_sku", ["user_id", "sku"], unique=True)
        batch.alter_column("user_id", existing_type=sa.Integer(), nullable=True)
