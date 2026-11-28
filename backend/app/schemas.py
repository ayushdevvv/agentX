from pydantic import BaseModel, Field, ConfigDict
from typing import Literal

Persona = Literal["cooperative", "hard_bargainer", "manipulator", "extreme_anchor", "deadlock", "strategic_bundle"]


class ProductCreate(BaseModel):
    sku: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=180)
    category: str = Field(min_length=2, max_length=80)
    description: str = ""
    unit_price: float = Field(gt=0)
    unit_cost: float = Field(gt=0)
    stock: int = Field(ge=0)
    tags: list[str] = Field(default_factory=list)


class ProductUpdate(BaseModel):
    name: str | None = None
    category: str | None = None
    description: str | None = None
    unit_price: float | None = Field(default=None, gt=0)
    unit_cost: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)
    tags: list[str] | None = None
    active: bool | None = None


class PolicyUpdate(BaseModel):
    min_gross_margin_pct: float = Field(ge=0, lt=100)
    max_discount_pct: float = Field(ge=0, lt=100)
    max_quantity_per_order: int = Field(ge=1, le=10000)


class NegotiationCreate(BaseModel):
    buyer_name: str = Field(default="ProcureMind / A-17", max_length=100)
    persona: Persona = "cooperative"
    product_id: int
    quantity: int = Field(ge=1, le=10000)
    buyer_budget: float | None = Field(default=None, gt=0, description="Per-unit budget in the store currency")
    opening_offer: float | None = Field(default=None, gt=0, description="Buyer opening offer per unit")
    buyer_message: str | None = None


class NegotiationStep(BaseModel):
    buyer_offer: float | None = Field(default=None, gt=0, description="Per-unit offer")
    buyer_message: str | None = None
    auto_buyer: bool = False


class SimulationRequest(BaseModel):
    negotiation_id: str | None = None
    product_id: int | None = None
    quantity: int = Field(default=1, ge=1, le=10000)
    buyer_budget: float | None = Field(default=None, gt=0)
    buyer_offer: float | None = Field(default=None, gt=0)
    buyer_persona: Persona = "cooperative"
    opening_anchors: list[float] = Field(default_factory=list)


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sku: str
    name: str
    category: str
    description: str
    unit_price: float
    unit_cost: float
    stock: int
    tags: list[str]
    active: bool


class PolicyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category: str
    min_gross_margin_pct: float
    max_discount_pct: float
    max_quantity_per_order: int
