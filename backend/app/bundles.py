from .engine import validate_line


def build_bundle_options(db, anchor_product, anchor_policy, quantity: int, limit: int = 5, user_id: int | None = None) -> list[dict]:
    """Generate explicit multi-line offers. Every line is independently checked."""
    if db is None:
        return []
    from .models import Product, CategoryPolicy
    products = db.query(Product).filter(Product.user_id == user_id, Product.active.is_(True), Product.id != anchor_product.id, Product.stock >= quantity).all()
    anchor_tags = set(anchor_product.tags or [])
    ranked = sorted(products, key=lambda p: (
        0 if anchor_tags.intersection(set(p.tags or [])) else 1,
        0 if p.category == anchor_product.category else 1,
        abs(p.unit_price - anchor_product.unit_price * 0.08),
    ))
    results = []
    for addon in ranked[:limit]:
        addon_policy = db.query(CategoryPolicy).filter(CategoryPolicy.user_id == user_id, CategoryPolicy.category == addon.category).first()
        if not addon_policy:
            continue
        anchor_price = max(anchor_product.unit_cost / (1 - anchor_policy.min_gross_margin_pct / 100),
                           anchor_product.unit_price * (1 - anchor_policy.max_discount_pct / 100))
        addon_price = max(addon.unit_cost / (1 - addon_policy.min_gross_margin_pct / 100),
                          addon.unit_price * (1 - addon_policy.max_discount_pct / 100))
        anchor_check = validate_line(anchor_product, anchor_policy, quantity, anchor_price)
        addon_check = validate_line(addon, addon_policy, quantity, addon_price)
        lines = [
            {"product_id": anchor_product.id, "sku": anchor_product.sku, "name": anchor_product.name, "quantity": quantity, "unit_price": round(anchor_price, 2), "gross_profit": anchor_check["gross_profit"], "policy_valid": anchor_check["passed"]},
            {"product_id": addon.id, "sku": addon.sku, "name": addon.name, "quantity": quantity, "unit_price": round(addon_price, 2), "gross_profit": addon_check["gross_profit"], "policy_valid": addon_check["passed"]},
        ]
        results.append({
            "id": f"bundle-{anchor_product.id}-{addon.id}",
            "name": f"{anchor_product.name} + {addon.name}",
            "lines": lines,
            "bundle_total": round((anchor_price + addon_price) * quantity, 2),
            "gross_profit": round((anchor_check["gross_profit"] or 0) + (addon_check["gross_profit"] or 0), 2),
            "policy_valid": anchor_check["passed"] and addon_check["passed"],
            "value_logic": "Complementary catalogue items; no cross-subsidy is permitted below either line's policy floor.",
        })
    return results
