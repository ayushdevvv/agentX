from datetime import datetime, timezone
from sqlalchemy import String, Float, Integer, Boolean, DateTime, ForeignKey, Text, JSON, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sku: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(180), index=True)
    category: Mapped[str] = mapped_column(String(80), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    unit_price: Mapped[float] = mapped_column(Float)
    unit_cost: Mapped[float] = mapped_column(Float)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    tags: Mapped[list] = mapped_column(JSON, default=list)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class CategoryPolicy(Base):
    __tablename__ = "category_policies"
    __table_args__ = (UniqueConstraint("category", name="uq_policy_category"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    category: Mapped[str] = mapped_column(String(80), index=True)
    min_gross_margin_pct: Mapped[float] = mapped_column(Float, default=18.0)
    max_discount_pct: Mapped[float] = mapped_column(Float, default=15.0)
    max_quantity_per_order: Mapped[int] = mapped_column(Integer, default=100)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class Negotiation(Base):
    __tablename__ = "negotiations"
    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    buyer_name: Mapped[str] = mapped_column(String(100), default="Buyer Agent")
    persona: Mapped[str] = mapped_column(String(40), default="cooperative")
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    product_name: Mapped[str] = mapped_column(String(180))
    quantity: Mapped[int] = mapped_column(Integer)
    buyer_budget: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="active", index=True)
    round_number: Mapped[int] = mapped_column(Integer, default=0)
    opening_anchor: Mapped[float | None] = mapped_column(Float, nullable=True)
    latest_buyer_offer: Mapped[float | None] = mapped_column(Float, nullable=True)
    latest_seller_offer: Mapped[float | None] = mapped_column(Float, nullable=True)
    final_unit_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    final_profit: Mapped[float | None] = mapped_column(Float, nullable=True)
    last_decision: Mapped[str | None] = mapped_column(String(40), nullable=True)
    transcript: Mapped[list] = mapped_column(JSON, default=list)
    bundle_items: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, index=True)
    product: Mapped[Product] = relationship()


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    negotiation_id: Mapped[str | None] = mapped_column(String(36), index=True, nullable=True)
    event_type: Mapped[str] = mapped_column(String(60), index=True)
    severity: Mapped[str] = mapped_column(String(20), default="info")
    message: Mapped[str] = mapped_column(Text)
    evidence: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
