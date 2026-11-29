from .engine import build_counterfactuals, safe_floor, validate_line, choose_decision
from .bundles import build_bundle_options


def simulate_future(product, policy, quantity: int, budget: float | None, buyer_offer: float | None,
                    persona: str, round_number: int = 1, opening_anchors: list[float] | None = None,
                    previous_rejections: int = 0, db=None, user_id: int | None = None) -> dict:
    paths = build_counterfactuals(product, policy, quantity, budget, buyer_offer, persona, round_number, previous_rejections)
    anchor_trials = []
    anchors = opening_anchors or [product.unit_price * 0.55, product.unit_price * 0.75, product.unit_price * 0.9]
    floor = safe_floor(product, policy)
    for anchor in anchors[:8]:
        anchor = float(anchor)
        # Replay the same store/product/quantity/budget under a different buyer opening offer.
        # The chosen response may rationally change when an offer clears policy, but the
        # seller's reservation floor must remain derived from store data alone.
        replay = choose_decision(
            product=product, policy=policy, quantity=quantity, budget=budget,
            buyer_offer=anchor, persona=persona, round_number=round_number,
            previous_rejections=previous_rejections, current_seller_offer=None,
            buyer_message=None,
        )
        anchor_trials.append({
            "buyer_anchor": round(anchor, 2),
            "seller_reservation_floor": floor,
            "recommended_action": replay["action"],
            "recommended_unit_price": replay.get("unit_price"),
            "policy_valid": replay["action"] == "walk_away" or bool(replay.get("validation", {}).get("passed", True)),
            "policy_floor_unchanged": True,
            "anchor_effect_on_floor": 0.0,
            "interpretation": "The opening offer may change the rational response when it is policy-valid, but cannot change the store-derived reservation floor.",
        })
    bundles = build_bundle_options(db, product, policy, quantity, user_id=user_id) if db is not None else []
    valid_paths = [p for p in paths if p["policy_valid"]]
    best = valid_paths[0] if valid_paths else None
    return {
        "current_state": {"product_id": product.id, "product_name": product.name, "quantity": quantity,
                           "list_price": product.unit_price, "unit_cost": product.unit_cost,
                           "buyer_budget": budget, "buyer_offer": buyer_offer, "round": round_number,
                           "remaining_rounds": max(0, 10 - round_number)},
        "recommendation": {"action": best["action"] if best else "walk_away",
                           "unit_price": best["unit_price"] if best else None,
                           "expected_profit_estimate": best["expected_profit"] if best else 0,
                           "acceptance_estimate": best["acceptance_estimate"] if best else 0,
                           "confidence_label": "heuristic estimate; requires calibration"},
        "paths": paths,
        "anchor_sensitivity": anchor_trials,
        "bundle_options": bundles,
        "method": "Enumerated, policy-filtered futures with heuristic acceptance estimates; not a learned forecast.",
    }


def simulate_with_inventory(product, policy, requested_quantity: int, budget: float | None, buyer_offer: float | None,
                            persona: str, round_number: int = 1, opening_anchors: list[float] | None = None,
                            previous_rejections: int = 0, db=None, user_id: int | None = None) -> dict:
    """Run a planning simulation without confusing demand with executable inventory.

    The requested quantity may exceed current stock or the store's per-order limit.
    In that case the Twin models only the quantity that could safely be fulfilled now,
    and reports the remainder explicitly. This is a simulation only; it never reserves
    inventory or authorises a sale.
    """
    requested = max(1, int(requested_quantity))
    available = max(0, int(product.stock or 0))
    order_limit = max(0, int(policy.max_quantity_per_order or 0))
    fulfillable = min(requested, available, order_limit)
    stock_shortfall = max(0, requested - available)
    policy_shortfall = max(0, min(requested, available) - order_limit)

    if fulfillable > 0:
        result = simulate_future(
            product, policy, fulfillable, budget, buyer_offer, persona, round_number,
            opening_anchors, previous_rejections, db=db, user_id=user_id,
        )
    else:
        floor = safe_floor(product, policy)
        anchors = opening_anchors or [product.unit_price * 0.55, product.unit_price * 0.75, product.unit_price * 0.9]
        anchor_trials = [{
            "buyer_anchor": round(float(anchor), 2),
            "seller_reservation_floor": floor,
            "recommended_action": "walk_away",
            "recommended_unit_price": None,
            "policy_valid": False,
            "inventory_valid": False,
            "policy_floor_unchanged": True,
            "anchor_effect_on_floor": 0.0,
            "interpretation": "No units are available to fulfil now; the buyer anchor cannot override inventory."
        } for anchor in anchors[:8]]
        result = {
            "current_state": {
                "product_id": product.id, "product_name": product.name,
                "quantity": 0, "requested_quantity": requested,
                "list_price": product.unit_price, "unit_cost": product.unit_cost,
                "buyer_budget": budget, "buyer_offer": buyer_offer,
                "round": round_number, "remaining_rounds": max(0, 10 - round_number),
            },
            "recommendation": {
                "action": "walk_away", "unit_price": None,
                "expected_profit_estimate": 0, "acceptance_estimate": 0,
                "confidence_label": "not applicable; no current inventory",
                "reason": "No units are currently available. Restock or revise the requested fulfilment date before making an offer.",
            },
            "paths": [], "anchor_sensitivity": anchor_trials, "bundle_options": [],
            "method": "Inventory-constrained planning. No executable price paths exist while current stock is zero.",
        }

    result["current_state"]["requested_quantity"] = requested
    result["inventory"] = {
        "requested_quantity": requested,
        "available_stock": available,
        "max_quantity_per_order": order_limit,
        "fulfillable_quantity": fulfillable,
        "stock_shortfall": stock_shortfall,
        "order_limit_shortfall": policy_shortfall,
        "unfulfillable_quantity": requested - fulfillable,
        "full_quantity_available": fulfillable == requested,
        "status": (
            "available" if fulfillable == requested else
            "out_of_stock" if fulfillable == 0 else
            "partial_stock_and_order_limit" if stock_shortfall and policy_shortfall else
            "partial_stock" if stock_shortfall else
            "partial_order_limit"
        ),
        "simulation_scope": "Only fulfillable_quantity is priced and evaluated. The unfulfillable remainder is not offered, reserved, or represented as available.",
    }
    if fulfillable > 0:
        result["current_state"]["quantity"] = fulfillable
        result["recommendation"]["quantity"] = fulfillable
        result["recommendation"]["reason"] = result["recommendation"].get("reason") or (
            "Recommendation applies only to currently fulfillable inventory."
            if fulfillable < requested else "Full requested quantity is currently fulfillable."
        )
    return result
