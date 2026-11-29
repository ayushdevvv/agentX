"""Import merchant catalogue and category policies from CSV + JSON fixtures.

Usage:
  python scripts/import_store.py --user-email owner@store.com --csv store.csv --policy policy.json
  python scripts/import_store.py --user-email owner@store.com --csv store.csv --policy policy.json --replace

The official starter kit's exact headers were not supplied with the brief. This importer
supports common aliases; inspect and extend the alias maps if the official files differ.
"""
import argparse
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.database import Base, engine, SessionLocal
from app.models import Product, CategoryPolicy, User

ALIASES = {
    "sku": ["sku", "product_id", "id", "code", "product_code"],
    "name": ["name", "product", "product_name", "title"],
    "category": ["category", "product_category", "type"],
    "description": ["description", "details"],
    "unit_price": ["unit_price", "price", "selling_price", "mrp", "list_price"],
    "unit_cost": ["unit_cost", "cost", "purchase_cost", "cost_price"],
    "stock": ["stock", "quantity", "inventory", "available_stock", "units"],
    "tags": ["tags", "keywords"],
}


def first(row, aliases, required=True, default=None):
    lower = {str(k).strip().lower(): v for k, v in row.items()}
    for key in aliases:
        if key in lower and str(lower[key]).strip() != "":
            return lower[key]
    if required:
        raise ValueError(f"Missing required column. Expected one of: {', '.join(aliases)}")
    return default


def percent(value):
    n = float(value)
    return n * 100 if 0 < n <= 1 else n


def import_data(csv_path: Path, policy_path: Path, user_email: str, replace: bool = False):
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise ValueError("Catalogue CSV is empty")
    policy_data = json.loads(policy_path.read_text(encoding="utf-8"))
    category_map = policy_data.get("categories", policy_data) if isinstance(policy_data, dict) else None
    if not isinstance(category_map, dict):
        raise ValueError("Policy JSON must be a category-to-policy object")
    catalogue_categories = {str(first(row, ALIASES["category"])).strip() for row in rows}
    missing_policies = catalogue_categories - {str(category) for category in category_map}
    if missing_policies:
        raise ValueError("Missing category policies for: " + ", ".join(sorted(missing_policies)))

    created, updated = 0, 0
    with SessionLocal() as db:
        merchant = db.query(User).filter(User.email == user_email.strip().lower(), User.is_active.is_(True)).first()
        if not merchant:
            raise ValueError(f"No active AgentX account found for {user_email}. Create the workspace before importing store data.")

        if replace:
            # Deactivate old catalogue rows without destroying negotiation/audit history.
            db.query(Product).filter(Product.user_id == merchant.id).update({Product.active: False}, synchronize_session=False)

        seen_skus = set()
        for row in rows:
            sku = str(first(row, ALIASES["sku"])).strip()
            if sku in seen_skus:
                raise ValueError(f"Duplicate SKU in import file: {sku}")
            seen_skus.add(sku)
            name = str(first(row, ALIASES["name"])).strip()
            category = str(first(row, ALIASES["category"])).strip()
            tags_raw = first(row, ALIASES["tags"], required=False, default="")
            tags = [x.strip() for x in str(tags_raw).replace(";", ",").split(",") if x.strip()]
            values = {
                "sku": sku, "name": name, "category": category,
                "description": str(first(row, ALIASES["description"], required=False, default="")),
                "unit_price": float(first(row, ALIASES["unit_price"])),
                "unit_cost": float(first(row, ALIASES["unit_cost"])),
                "stock": int(float(first(row, ALIASES["stock"]))), "tags": tags, "active": True,
            }
            if not sku or not name or not category:
                raise ValueError("SKU, product name and category must be non-empty")
            if values["unit_cost"] <= 0 or values["unit_price"] <= 0 or values["stock"] < 0:
                raise ValueError(f"Invalid price/cost/stock for SKU {sku}")
            product = db.query(Product).filter(Product.user_id == merchant.id, Product.sku == sku).first()
            if product:
                for key, value in values.items():
                    setattr(product, key, value)
                updated += 1
            else:
                db.add(Product(user_id=merchant.id, **values))
                created += 1

        for category, rule in category_map.items():
            if not isinstance(rule, dict):
                raise ValueError(f"Policy for {category} must be an object")
            min_margin = percent(rule.get("min_gross_margin_pct", rule.get("minimum_margin", rule.get("min_margin", 18))))
            max_discount = percent(rule.get("max_discount_pct", rule.get("maximum_discount", rule.get("max_discount", 15))))
            max_qty = int(rule.get("max_quantity_per_order", rule.get("max_quantity", 10000)))
            if not 0 <= min_margin < 100 or not 0 <= max_discount < 100 or max_qty < 1:
                raise ValueError(f"Invalid policy limits for category {category}")
            policy = db.query(CategoryPolicy).filter(CategoryPolicy.user_id == merchant.id, CategoryPolicy.category == str(category)).first()
            values = {"min_gross_margin_pct": min_margin, "max_discount_pct": max_discount, "max_quantity_per_order": max_qty}
            if policy:
                for key, value in values.items(): setattr(policy, key, value)
            else:
                db.add(CategoryPolicy(user_id=merchant.id, category=str(category), **values))
        db.commit()
    return {"merchant": user_email.strip().lower(), "catalogue_rows": len(rows), "created": created, "updated": updated, "policy_categories": len(category_map)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--user-email", required=True, help="Email of the existing merchant workspace owner")
    parser.add_argument("--csv", required=True, type=Path)
    parser.add_argument("--policy", required=True, type=Path)
    parser.add_argument("--replace", action="store_true", help="Delete existing catalogue and policies before import")
    args = parser.parse_args()
    print(json.dumps(import_data(args.csv, args.policy, args.user_email, args.replace), indent=2))
