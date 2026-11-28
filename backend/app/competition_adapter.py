"""Thin adapter boundary for the official Techfest harness.

The uploaded brief specifies a simple JSON message format but does not provide its exact
field schema. Map the official harness fields into this canonical shape rather than assuming
field names here match the organiser's private runner.
"""
from .engine import choose_decision, generate_seller_message, make_evidence


def decide_turn(*, product, policy, quantity: int, buyer_budget: float | None,
                buyer_offer: float | None, buyer_message: str | None,
                persona: str = "cooperative", round_number: int = 1,
                previous_rejections: int = 0, current_seller_offer: float | None = None) -> dict:
    decision = choose_decision(product, policy, quantity, buyer_budget, buyer_offer,
                               persona, round_number, previous_rejections,
                               current_seller_offer, buyer_message)
    action = decision["action"]
    validation = decision.get("validation")
    evidence = make_evidence(product, policy, quantity, decision.get("unit_price"),
                             decision.get("trust", {}), validation)
    return {
        "action": action,
        "unit_price": decision.get("unit_price"),
        "message": generate_seller_message(action, decision.get("unit_price"), quantity,
                                           product.name, decision.get("reason", "")),
        "evidence": evidence,
        "reason": decision.get("reason"),
    }
