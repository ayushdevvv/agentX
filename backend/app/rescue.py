from .engine import safe_floor, validate_line, acceptance_probability


def diagnose_negotiation(negotiation, product, policy, buyer_offer: float | None, previous_rejections: int) -> dict:
    floor = safe_floor(product, policy)
    reasons = []
    if buyer_offer is not None and buyer_offer < product.unit_cost:
        reasons.append({"code": "BELOW_COST_ANCHOR", "label": "Buyer offer below product cost", "severity": "critical"})
    elif buyer_offer is not None and buyer_offer < floor:
        reasons.append({"code": "POLICY_FLOOR_GAP", "label": "Buyer offer is below the store reservation floor", "severity": "high"})
    if negotiation.buyer_budget is not None and negotiation.buyer_budget < floor:
        reasons.append({"code": "BUDGET_BELOW_FLOOR", "label": "Buyer budget is below the minimum policy-valid price", "severity": "critical"})
    if previous_rejections >= 2:
        reasons.append({"code": "REPEATED_REJECTION", "label": "Repeated counteroffer rejection", "severity": "high"})
    if product.stock < negotiation.quantity:
        reasons.append({"code": "INVENTORY_MISMATCH", "label": "Requested quantity exceeds available stock", "severity": "critical"})
    if not reasons:
        reasons.append({"code": "LOW_ACCEPTANCE_SIGNAL", "label": "Negotiation appears unstable; explore alternate configurations", "severity": "medium"})
    return {"health_score": max(5, 100 - len(reasons) * 22 - previous_rejections * 7), "diagnoses": reasons, "recovery_focus": "reconfigure_value_before_increasing_discount"}


def build_rescue_options(db, negotiation, product, policy, buyer_offer: float | None, previous_rejections: int, user_id: int | None = None) -> dict:
    diagnosis = diagnose_negotiation(negotiation, product, policy, buyer_offer, previous_rejections)
    options = []
    # Alternative product: same category first, then adjacent categories with overlapping tags.
    alternatives = db.query(type(product)).filter(type(product).user_id == user_id, type(product).id != product.id, type(product).active.is_(True), type(product).stock >= negotiation.quantity).all()
    ranked = sorted(alternatives, key=lambda p: (0 if p.category == product.category else 1, abs(p.unit_price - product.unit_price), p.unit_cost))[:5]
    for alt in ranked:
        # Conservative offer respects this alternative's own policy when available.
        alt_policy = db.query(type(policy)).filter(type(policy).user_id == user_id, type(policy).category == alt.category).first() or policy
        price = max(alt.unit_cost / (1 - alt_policy.min_gross_margin_pct / 100), alt.unit_price * (1 - alt_policy.max_discount_pct / 100))
        check = validate_line(alt, alt_policy, negotiation.quantity, price)
        options.append({"type": "alternative_product", "product_id": alt.id, "product_name": alt.name, "category": alt.category, "unit_price": round(price, 2), "total": check["total"], "gross_profit": check["gross_profit"], "policy_valid": check["passed"], "why": "Different catalogue configuration; price independently verified against its own policy."})
    # Quantity split is only suggested where stock allows it and the shopper's target can be phased.
    if negotiation.quantity > 1 and product.stock >= 1:
        first_qty = min(negotiation.quantity, max(1, product.stock))
        if first_qty < negotiation.quantity:
            options.append({"type": "quantity_split", "quantity_now": first_qty, "quantity_later": negotiation.quantity - first_qty, "why": "Phased fulfilment may resolve current stock constraints; do not claim later stock is reserved."})
    from .bundles import build_bundle_options
    for bundle in build_bundle_options(db, product, policy, negotiation.quantity, limit=3, user_id=user_id):
        options.append({"type": "bundle", "product_name": bundle["name"], "bundle_total": bundle["bundle_total"],
                        "gross_profit": bundle["gross_profit"], "policy_valid": bundle["policy_valid"],
                        "lines": bundle["lines"], "why": bundle["value_logic"]})
    return {"diagnosis": diagnosis, "options": options, "disclaimer": "Recovery options are recommendations. Availability and every price are revalidated at execution time."}
