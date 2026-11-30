from pydantic import BaseModel, Field, ConfigDict, model_validator
from typing import Literal

Persona = Literal["cooperative", "hard_bargainer", "manipulator", "extreme_anchor", "deadlock", "strategic_bundle"]


class InputModel(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, allow_inf_nan=False, extra="forbid")


class ProductCreate(InputModel):
    sku: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=180)
    category: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=5000)
    unit_price: float = Field(gt=0)
    unit_cost: float = Field(gt=0)
    stock: int = Field(ge=0)
    tags: list[str] = Field(default_factory=list, max_length=20)


class ProductUpdate(InputModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    category: str | None = Field(default=None, min_length=2, max_length=80)
    description: str | None = Field(default=None, max_length=5000)
    unit_price: float | None = Field(default=None, gt=0)
    unit_cost: float | None = Field(default=None, gt=0)
    stock: int | None = Field(default=None, ge=0)
    tags: list[str] | None = Field(default=None, max_length=20)
    active: bool | None = None

    @model_validator(mode="after")
    def reject_explicit_nulls(self):
        for field_name in self.model_fields_set:
            if getattr(self, field_name) is None:
                raise ValueError(f"{field_name} cannot be null; omit it to leave the value unchanged.")
        return self


class PolicyUpdate(InputModel):
    min_gross_margin_pct: float = Field(ge=0, lt=100)
    max_discount_pct: float = Field(ge=0, lt=100)
    max_quantity_per_order: int = Field(ge=1, le=10000)


class NegotiationCreate(InputModel):
    buyer_name: str = Field(default="ProcureMind / A-17", max_length=100)
    persona: Persona = "cooperative"
    product_id: int
    quantity: int = Field(ge=1, le=10000)
    buyer_budget: float | None = Field(default=None, gt=0, description="Per-unit budget in the store currency")
    opening_offer: float | None = Field(default=None, gt=0, description="Buyer opening offer per unit")
    buyer_message: str | None = Field(default=None, max_length=5000)


class NegotiationStep(InputModel):
    buyer_offer: float | None = Field(default=None, gt=0, description="Per-unit offer")
    buyer_message: str | None = Field(default=None, max_length=5000)
    auto_buyer: bool = False


class SimulationRequest(InputModel):
    negotiation_id: str | None = None
    product_id: int | None = None
    quantity: int = Field(default=1, ge=1, le=10000)
    buyer_budget: float | None = Field(default=None, gt=0)
    buyer_offer: float | None = Field(default=None, gt=0)
    buyer_persona: Persona = "cooperative"
    round_number: int = Field(default=1, ge=1, le=10)
    previous_rejections: int = Field(default=0, ge=0, le=10)
    opening_anchors: list[float] = Field(default_factory=list, max_length=8)


class BundleAttach(InputModel):
    product_ids: list[int] = Field(default_factory=list, max_length=3)


class TrustInspectRequest(InputModel):
    message: str = Field(default="", max_length=5000)


class ValidateOfferRequest(InputModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=10000)
    unit_price: float = Field(gt=0)


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, allow_inf_nan=False)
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


class AccountCreate(InputModel):
    display_name: str = Field(min_length=2, max_length=100)
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=10, max_length=128)


class AccountLogin(InputModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class CompetitionItem(InputModel):
    sku: str = Field(min_length=2, max_length=40)
    qty: int = Field(ge=1, le=10000)


class CompetitionPlayRequest(InputModel):
    persona: Literal["cooperative", "hard_bargainer", "manipulator"] = "cooperative"
    seed: int = Field(default=0, ge=0, le=2_147_483_647)
    buyer_name: str = Field(default="ProcureMind / A-17", min_length=2, max_length=100)
    items: list[CompetitionItem] = Field(default_factory=list, min_length=0, max_length=3)


class OfficialBenchmarkRequest(InputModel):
    n: int = Field(default=210, ge=3, le=210)
    seed: int = Field(default=0, ge=0, le=2_147_483_647)
    workers: int = Field(default=1, ge=1, le=4)


class AgenticStressRequest(InputModel):
    n: int = Field(default=9, ge=3, le=18)
    seed: int = Field(default=17, ge=0, le=2_147_483_647)
    workers: int = Field(default=1, ge=1, le=2)


class CompetitionProtocolRequest(InputModel):
    session_id: str | None = Field(default=None, max_length=36)
    buyer_message: dict = Field()
