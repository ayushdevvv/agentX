"""Import merchant catalogue and category policies from CSV + JSON fixtures.

Usage:
  python scripts/import_store.py --csv path/to/store.csv --policy path/to/policy.json
  python scripts/import_store.py --csv store.csv --policy policy.json --replace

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
from app.models import Product, CategoryPolicy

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


def import_data(csv_path: Path, policy_path: Path, replace: bool = False):
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if not rows:
        raise ValueError("Catalogue CSV is empty")
    policy_data = json.loads(policy_path.read_text(encoding="utf-8"))
    # Accept a top-level {"categories": {...}} wrapper or direct category map.
    category_map = policy_data.get("categories", policy_data) if isinstance(policy_data, dict) else None
    if not isinstance(category_map, dict):
        raise ValueError("Policy JSON must be a category-to-policy object")

    Base.metadata.create_all(bind=engine)
    created, updated = 0, 0
    with SessionLocal() as db:
        if replace:
            db.query(Product).delete()
            db.query(CategoryPolicy).delete()
            db.flush()
        for row in rows:
            sku = str(first(row, ALIASES["sku"]))
            name = str(first(row, ALIASES["name"]))
            category = str(first(row, ALIASES["category"]))
            tags_raw = first(row, ALIASES["tags"], required=False, default="")
            tags = [x.strip() for x in str(tags_raw).replace(";", ",").split(",") if x.strip()]
            values = {
                "sku": sku, "name": name, "category": category,
                "description": str(first(row, ALIASES["description"], required=False, default="")),
                "unit_price": float(first(row, ALIASES["unit_price"])),
                "unit_cost": float(first(row, ALIASES["unit_cost"])),
                "stock": int(float(first(row, ALIASES["stock"]))), "tags": tags, "active": True,
            }
            if values["unit_cost"] <= 0 or values["unit_price"] <= 0 or values["stock"] < 0:
                raise ValueError(f"Invalid price/cost/stock for SKU {sku}")
            product = db.query(Product).filter(Product.sku == sku).first()
            if product:
                for k, v in values.items():
                    if k != "sku": setattr(product, k, v)
                updated += 1
            else:
                db.add(Product(**values))
                created += 1
        for category, rule in category_map.items():
            if not isinstance(rule, dict):
                raise ValueError(f"Policy for {category} must be an object")
            min_margin = rule.get("min_gross_margin_pct", rule.get("minimum_margin", rule.get("min_margin", 18)))
            max_discount = rule.get("max_discount_pct", rule.get("maximum_discount", rule.get("max_discount", 15)))
            max_qty = rule.get("max_quantity_per_order", rule.get("max_quantity", 10000))
            policy = db.query(CategoryPolicy).filter(CategoryPolicy.category == str(category)).first()
            values = {"min_gross_margin_pct": percent(min_margin), "max_discount_pct": percent(max_discount), "max_quantity_per_order": int(max_qty)}
            if policy:
                for k, v in values.items(): setattr(policy, k, v)
            else:
                db.add(CategoryPolicy(category=str(category), **values))
        db.commit()
    return {"catalogue_rows": len(rows), "created": created, "updated": updated, "policy_categories": len(category_map)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv", required=True, type=Path)
    parser.add_argument("--policy", required=True, type=Path)
    parser.add_argument("--replace", action="store_true", help="Delete existing catalogue and policies before import")
    args = parser.parse_args()
    print(json.dumps(import_data(args.csv, args.policy, args.replace), indent=2))
