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
