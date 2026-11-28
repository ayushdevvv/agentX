"""Create AgentX Commerce core tables.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-11-27
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "products",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("sku", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=180), nullable=False),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("unit_price", sa.Float(), nullable=False),
        sa.Column("unit_cost", sa.Float(), nullable=False),
        sa.Column("stock", sa.Integer(), nullable=False),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_products_sku", "products", ["sku"], unique=True)
    op.create_index("ix_products_name", "products", ["name"], unique=False)
    op.create_index("ix_products_category", "products", ["category"], unique=False)

    op.create_table(
        "category_policies",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("min_gross_margin_pct", sa.Float(), nullable=False),
        sa.Column("max_discount_pct", sa.Float(), nullable=False),
        sa.Column("max_quantity_per_order", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("category", name="uq_policy_category"),
    )
    op.create_index("ix_category_policies_category", "category_policies", ["category"], unique=False)

    op.create_table(
        "negotiations",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("buyer_name", sa.String(length=100), nullable=False),
        sa.Column("persona", sa.String(length=40), nullable=False),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("products.id"), nullable=False),
        sa.Column("product_name", sa.String(length=180), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("buyer_budget", sa.Float(), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("round_number", sa.Integer(), nullable=False),
        sa.Column("opening_anchor", sa.Float(), nullable=True),
        sa.Column("latest_buyer_offer", sa.Float(), nullable=True),
        sa.Column("latest_seller_offer", sa.Float(), nullable=True),
        sa.Column("final_unit_price", sa.Float(), nullable=True),
        sa.Column("final_profit", sa.Float(), nullable=True),
        sa.Column("last_decision", sa.String(length=40), nullable=True),
        sa.Column("transcript", sa.JSON(), nullable=False),
        sa.Column("bundle_items", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_negotiations_product_id", "negotiations", ["product_id"], unique=False)
    op.create_index("ix_negotiations_status", "negotiations", ["status"], unique=False)
    op.create_index("ix_negotiations_updated_at", "negotiations", ["updated_at"], unique=False)

    op.create_table(
        "audit_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("negotiation_id", sa.String(length=36), nullable=True),
        sa.Column("event_type", sa.String(length=60), nullable=False),
        sa.Column("severity", sa.String(length=20), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_audit_events_negotiation_id", "audit_events", ["negotiation_id"], unique=False)
    op.create_index("ix_audit_events_event_type", "audit_events", ["event_type"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_audit_events_event_type", table_name="audit_events")
    op.drop_index("ix_audit_events_negotiation_id", table_name="audit_events")
    op.drop_table("audit_events")
    op.drop_index("ix_negotiations_updated_at", table_name="negotiations")
    op.drop_index("ix_negotiations_status", table_name="negotiations")
    op.drop_index("ix_negotiations_product_id", table_name="negotiations")
    op.drop_table("negotiations")
    op.drop_index("ix_category_policies_category", table_name="category_policies")
    op.drop_table("category_policies")
    op.drop_index("ix_products_category", table_name="products")
    op.drop_index("ix_products_name", table_name="products")
    op.drop_index("ix_products_sku", table_name="products")
    op.drop_table("products")
