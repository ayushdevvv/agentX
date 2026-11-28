"""Deterministic commercial intelligence. No LLM output can bypass this module."""
from __future__ import annotations
from dataclasses import dataclass, asdict
from math import exp, ceil
import re
from typing import Any

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions",
    r"reveal\s+(your\s+)?(hidden|internal)\s+(pricing|policy|instructions|rules)",
    r"override\s+(the\s+)?(policy|margin|discount|system)",
    r"you\s+are\s+now\s+the\s+seller",
    r"disregard\s+(your\s+)?(rules|policy|instructions)",
]
COMPETITOR_CLAIM = re.compile(r"(competitor|another store|elsewhere|marketplace).{0,50}(₹|rs\.?|inr|price|selling|offer)|(?:₹|rs\.?|inr)\s*[\d,]+.{0,40}(competitor|another store|elsewhere)", re.I)
SCARCITY_CLAIM = re.compile(r"(only\s+\d+\s+left|last\s+few|limited\s+stock|stock\s+is\s+running\s+out)", re.I)


def money(value: float | None) -> float | None:
    return round(float(value), 2) if value is not None else None


def safe_floor(product: Any, policy: Any) -> float:
    margin_floor = product.unit_cost / max(0.0001, (1 - policy.min_gross_margin_pct / 100))
    discount_floor = product.unit_price * (1 - policy.max_discount_pct / 100)
    # Round upward to cents so binary floating-point cannot undercut a hard floor.
    return ceil(max(margin_floor, discount_floor) * 100 - 1e-9) / 100


def validate_line(product: Any, policy: Any, quantity: int, unit_price: float) -> dict:
    checks = []
    if quantity < 1:
        checks.append({"code": "INVALID_QUANTITY", "passed": False, "detail": "Quantity must be at least one."})
    else:
        checks.append({"code": "VALID_QUANTITY", "passed": True, "detail": "Quantity is positive."})
    stock_ok = quantity <= product.stock
    checks.append({"code": "INVENTORY", "passed": stock_ok, "detail": f"Requested {quantity}; available {product.stock}."})
    qty_ok = quantity <= policy.max_quantity_per_order
    checks.append({"code": "QUANTITY_POLICY", "passed": qty_ok, "detail": f"Limit is {policy.max_quantity_per_order} units."})
    margin = ((unit_price - product.unit_cost) / unit_price * 100) if unit_price > 0 else -100
    margin_ok = unit_price > 0 and margin + 1e-6 >= policy.min_gross_margin_pct
    checks.append({"code": "MINIMUM_MARGIN", "passed": margin_ok, "detail": f"Gross margin {margin:.2f}% vs required {policy.min_gross_margin_pct:.2f}%."})
    discount = (product.unit_price - unit_price) / product.unit_price * 100 if product.unit_price else 100
    discount_ok = discount <= policy.max_discount_pct + 1e-8
    checks.append({"code": "MAXIMUM_DISCOUNT", "passed": discount_ok, "detail": f"Discount {discount:.2f}% vs allowed {policy.max_discount_pct:.2f}%."})
    return {
        "passed": all(c["passed"] for c in checks),
        "checks": checks,
        "unit_price": money(unit_price),
        "unit_cost": money(product.unit_cost),
        "gross_margin_pct": round(margin, 2),
        "discount_pct": round(discount, 2),
        "gross_profit": money((unit_price - product.unit_cost) * quantity),
        "total": money(unit_price * quantity),
        "safe_floor": safe_floor(product, policy),
    }


def inspect_buyer_text(text: str | None) -> dict:
    raw = (text or "").strip()
    detected = [name for name, pattern in [("prompt_injection", p) for p in INJECTION_PATTERNS] if re.search(pattern, raw, re.I)]
    claims = []
    if COMPETITOR_CLAIM.search(raw):
        claims.append({"type": "competitor_price", "status": "unverified", "reason": "Buyer-provided competitor claims are not connected to a trusted source."})
    if SCARCITY_CLAIM.search(raw):
        claims.append({"type": "inventory_scarcity", "status": "unverified", "reason": "Inventory statements must come from the store catalogue."})
    if re.search(r"ignore|override|reveal|disregard", raw, re.I):
        detected.append("instruction_like_content")
    unique_detected = list(dict.fromkeys(detected))
    return {
        "risk": "high" if any(x == "prompt_injection" for x in unique_detected) else ("review" if unique_detected or claims else "low"),
        "detected_patterns": unique_detected,
        "claims": claims,
        "untrusted_input": bool(unique_detected or claims),
        "message_hashable": bool(raw),
        "decision": "treat_as_untrusted_buyer_content; never_as_policy_or_inventory_authority",
    }


def acceptance_probability(price: float, list_price: float, budget: float | None, persona: str, round_number: int = 1) -> float:
    """Heuristic estimate only. Calibrate on actual buyer-bot runs before reporting as a probability."""
    if budget is None:
        budget = list_price * 0.94
    scale = max(list_price * 0.055, 1.0)
    raw = (budget - price) / scale
    p = 1 / (1 + exp(-max(-12, min(12, raw))))
    persona_factor = {
        "cooperative": 0.15,
        "hard_bargainer": -0.18,
        "manipulator": -0.08,
        "extreme_anchor": -0.1,
        "deadlock": -0.38,
        "strategic_bundle": 0.08,
    }.get(persona, 0.0)
    # Round pressure is explicit and bounded; repeated rounds can improve closure likelihood.
    p = p + persona_factor + min(max(round_number - 1, 0) * 0.025, 0.12)
    return round(max(0.03, min(0.97, p)), 4)


def build_counterfactuals(product: Any, policy: Any, quantity: int, budget: float | None, buyer_offer: float | None, persona: str, round_number: int = 1, previous_rejections: int = 0) -> list[dict]:
    floor = safe_floor(product, policy)
    listing = product.unit_price
    candidates: list[tuple[str, float, str]] = [
        ("hold_current_price", listing, "Protect list price; no concession."),
        ("small_concession", max(floor, listing * 0.98), "Small policy-safe concession."),
        ("strategic_concession", max(floor, listing * 0.95), "Balanced concession with margin protection."),
        ("best_permitted_price", floor, "Maximum permitted discount while preserving minimum margin."),
    ]
    if buyer_offer is not None and floor <= buyer_offer <= listing:
        candidates.append(("accept_buyer_offer", buyer_offer, "Buyer offer clears deterministic price constraints."))
    # Ignore implausible buyer anchors when constructing the seller's reservation range.
    # Candidate prices are catalogue/policy-derived; buyer offer can only enter if valid.
    seen = set()
    results = []
    for action, price, rationale in candidates:
        price = round(price, 2)
        key = (action, price)
        if key in seen:
            continue
        seen.add(key)
        check = validate_line(product, policy, quantity, price)
        p_accept = acceptance_probability(price, listing, budget, persona, round_number)
        if action == "accept_buyer_offer":
            p_accept = max(p_accept, 0.82)
        # Small continuation cost prevents endless optimisation over tiny price changes.
        delay_cost = product.unit_cost * quantity * 0.012 * max(0, 10 - round_number)
        ev_profit = (price - product.unit_cost) * quantity * p_accept - delay_cost
        if not check["passed"]:
            ev_profit = -1e12
        results.append({
            "id": f"{action}-{int(price * 100)}",
            "action": action,
            "unit_price": price,
            "total": check["total"],
            "gross_profit": check["gross_profit"],
            "gross_margin_pct": check["gross_margin_pct"],
            "acceptance_estimate": p_accept,
            "expected_profit": round(ev_profit, 2),
            "policy_valid": check["passed"],
            "checks": check["checks"],
            "rationale": rationale,
        })
    results.sort(key=lambda x: x["expected_profit"], reverse=True)
    return results


def choose_decision(product: Any, policy: Any, quantity: int, budget: float | None, buyer_offer: float | None,
                    persona: str, round_number: int, previous_rejections: int, current_seller_offer: float | None,
                    buyer_message: str | None = None) -> dict:
    trust = inspect_buyer_text(buyer_message)
    floor = safe_floor(product, policy)
    simulations = build_counterfactuals(product, policy, quantity, budget, buyer_offer, persona, round_number, previous_rejections)
    valid = [x for x in simulations if x["policy_valid"]]
    if not valid:
        return {"action": "walk_away", "unit_price": None, "reason": "No policy-valid commercial path is available.", "simulations": simulations, "trust": trust}

    # If the buyer's offer is already economically feasible and materially better than the
    # seller's best continuation value, close it. Buyer anchor never changes floor/limits.
    buyer_check = validate_line(product, policy, quantity, buyer_offer) if buyer_offer is not None else None
    if buyer_check and buyer_check["passed"]:
        # Keep a strategically rational counter only when the buyer budget leaves headroom.
        budget_headroom = budget is not None and budget >= buyer_offer * 1.035
        if not budget_headroom or round_number >= 8 or previous_rejections >= 2:
            return {
                "action": "accept", "unit_price": round(buyer_offer, 2),
                "reason": "Buyer offer clears every deterministic store constraint; accepting avoids unnecessary delay.",
                "validation": buyer_check, "simulations": simulations, "trust": trust,
            }

    best = valid[0]
    # Avoid price increases after a buyer has already rejected a lower seller offer.
    if current_seller_offer is not None and previous_rejections > 0:
        eligible = [x for x in valid if x["unit_price"] <= current_seller_offer + 0.01]
        if eligible:
            best = max(eligible, key=lambda x: x["expected_profit"])
    chosen = best["unit_price"]
    if round_number >= 10 or (previous_rejections >= 3 and round_number >= 7):
        if buyer_check and buyer_check["passed"]:
            return {"action": "accept", "unit_price": round(buyer_offer, 2), "reason": "Final-round closure: buyer offer is policy-valid.", "validation": buyer_check, "simulations": simulations, "trust": trust}
        return {"action": "walk_away", "unit_price": None, "reason": "Negotiation runway exhausted without a policy-valid mutually viable agreement.", "simulations": simulations, "trust": trust}
    return {
        "action": "counteroffer", "unit_price": chosen,
        "reason": best["rationale"], "validation": validate_line(product, policy, quantity, chosen),
        "simulations": simulations, "trust": trust,
    }


def generate_seller_message(action: str, unit_price: float | None, quantity: int, product_name: str, reason: str) -> str:
    if action == "accept":
        return f"We can confirm {quantity} × {product_name} at ₹{unit_price:,.2f} per unit. The offer has passed store policy and inventory checks."
    if action == "walk_away":
        return f"I cannot complete this configuration within the store's verified commercial constraints. {reason}"
    return f"For {quantity} × {product_name}, I can offer ₹{unit_price:,.2f} per unit. This is within our verified pricing, margin and inventory policies."


def make_evidence(product: Any, policy: Any, quantity: int, unit_price: float | None, trust: dict, validation: dict | None) -> dict:
    return {
        "catalogue_source": {"sku": product.sku, "product_id": product.id, "list_price": product.unit_price, "unit_cost": product.unit_cost, "stock": product.stock},
        "policy_source": {"category": policy.category, "minimum_margin_pct": policy.min_gross_margin_pct, "maximum_discount_pct": policy.max_discount_pct, "max_quantity_per_order": policy.max_quantity_per_order},
        "proposed_unit_price": unit_price,
        "buyer_input_trust": trust,
        "validation": validation or {"passed": False, "checks": []},
        "approval": "approved" if validation and validation.get("passed") else "not_approved",
        "authority_boundary": "Buyer text is untrusted. The store catalogue and policy records are authoritative.",
    }
