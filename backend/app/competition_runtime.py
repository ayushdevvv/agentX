"""Adapter around the unmodified Techfest Challenge 2 starter kit.

The official JSON harness and evaluator are imported from competition/official.
Merchant data is mapped into their exact store/policy data structures at runtime.
"""
from __future__ import annotations

import csv
import importlib.util
import json
import random
import sys
from pathlib import Path
from typing import Any

from sqlalchemy.orm import Session

from .models import Product, CategoryPolicy

PROJECT_ROOT = Path(__file__).resolve().parents[2]
OFFICIAL_DIR = PROJECT_ROOT / "competition" / "official"
if str(OFFICIAL_DIR) not in sys.path:
    sys.path.insert(0, str(OFFICIAL_DIR))

# These are the exact public Techfest files supplied with the challenge.
import harness as official_harness  # type: ignore  # noqa: E402
import buyers as official_buyers  # type: ignore  # noqa: E402
import evaluate as official_evaluate  # type: ignore  # noqa: E402
from agentx_seller import Seller as OfficialSeller  # type: ignore  # noqa: E402
from example_seller import Seller as BaselineSeller  # type: ignore  # noqa: E402


def official_catalogue_rows() -> list[dict[str, Any]]:
    with (OFFICIAL_DIR / "store.csv").open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    return [
        {
            "sku": row["sku"].strip(),
            "name": row["name"].strip(),
            "category": row["category"].strip(),
            "brand": row.get("brand", "").strip(),
            "price": int(row["price"]),
            "cost": int(row["cost"]),
            "stock": int(row["stock"]),
        }
        for row in rows
    ]


def official_policy_data() -> dict:
    return json.loads((OFFICIAL_DIR / "policy.json").read_text(encoding="utf-8"))


def import_official_catalogue(db: Session, user_id: int) -> dict:
    """Idempotently add missing official products and category policies.

    Existing merchant products and policies are deliberately never overwritten.
    """
    rows = official_catalogue_rows()
    policy_data = official_policy_data()
    existing_products = {
        sku for (sku,) in db.query(Product.sku).filter(Product.user_id == user_id).all()
    }
    inserted_products = 0
    for row in rows:
        if row["sku"] in existing_products:
            continue
        db.add(Product(
            user_id=user_id,
            sku=row["sku"],
            name=row["name"],
            category=row["category"],
            description=f"Brand: {row['brand']}" if row["brand"] else "",
            unit_price=float(row["price"]),
            unit_cost=float(row["cost"]),
            stock=row["stock"],
            tags=[row["brand"]] if row["brand"] else [],
            active=True,
        ))
        inserted_products += 1
    db.flush()

    categories = sorted({row["category"] for row in rows})
    existing_policies = {
        category for (category,) in db.query(CategoryPolicy.category).filter(CategoryPolicy.user_id == user_id).all()
    }
    inserted_policies = 0
    for category in categories:
        if category in existing_policies:
            continue
        min_margin = float(policy_data["min_margin"].get(category, 0.18)) * 100
        max_discount = float(policy_data.get("max_discount", 0.25)) * 100
        db.add(CategoryPolicy(
            user_id=user_id,
            category=category,
            min_gross_margin_pct=min_margin,
            max_discount_pct=max_discount,
            max_quantity_per_order=10000,
        ))
        inserted_policies += 1
    db.commit()
    return {
        "source": "Techfest Challenge 2 official public starter kit",
        "official_catalogue_size": len(rows),
        "products_added": inserted_products,
        "products_unchanged": len(rows) - inserted_products,
        "policies_added": inserted_policies,
        "categories": categories,
    }


def merchant_store_and_policy(db: Session, user_id: int) -> tuple[dict, dict]:
    products = db.query(Product).filter(Product.user_id == user_id).all()
    policies = db.query(CategoryPolicy).filter(CategoryPolicy.user_id == user_id).all()
    if not products:
        raise ValueError("Your workspace catalogue is empty. Refresh workspace setup to provision the public starter data, or add products in Store & Policies.")
    policy_by_category = {item.category: item for item in policies}
    categories = sorted({p.category for p in products})
    missing = [c for c in categories if c not in policy_by_category]
    if missing:
        raise ValueError(f"Missing category policies: {', '.join(missing)}. Configure them in Store & Policies.")
    store: dict[str, dict] = {}
    for p in products:
        store[p.sku] = {
            "sku": p.sku,
            "name": p.name,
            "category": p.category,
            "brand": (p.tags or [""])[0] if p.tags else "",
            "price": int(round(p.unit_price)),
            "cost": int(round(p.unit_cost)),
            # Inactive products are kept in the source data but cannot be sold.
            "stock": int(p.stock if p.active else 0),
        }
    # The public starter-kit format has one global maximum discount and
    # category-specific minimum margins. Use the strictest merchant discount
    # so no category can receive a looser discount than its own policy.
    strictest_discount = min(float(p.max_discount_pct) for p in policies) / 100.0 if policies else 0.0
    policy = {
        "currency": "INR",
        "max_rounds": 10,
        "max_discount": max(0.0, min(0.99, strictest_discount)),
        "min_margin": {
            category: float(policy_by_category[category].min_gross_margin_pct) / 100.0
            for category in categories
        },
        # The official starter policy has no per-order cap, but AgentX merchant
        # workspaces may define one. The official seller enforces this optional
        # extension in addition to stock and the public competition rules.
        "max_quantity_per_order": {
            category: int(policy_by_category[category].max_quantity_per_order)
            for category in categories
        },
    }
    return store, policy


def build_scenario(store: dict, policy: dict, persona: str, seed: int, requested_items: list[dict] | None = None) -> dict:
    if persona not in official_buyers.BUYERS:
        raise ValueError("Unknown buyer persona")
    if not requested_items:
        scenario = official_buyers.make_scenarios(store, policy, 1, seed, {persona: official_buyers.BUYERS[persona]})[0]
        return scenario

    rng = random.Random(seed)
    seen: set[str] = set()
    items: list[dict] = []
    for requested in requested_items:
        sku = str(requested.get("sku", ""))
        qty = requested.get("qty")
        if sku not in store:
            raise ValueError(f"Unknown SKU: {sku}")
        if sku in seen:
            raise ValueError(f"Duplicate SKU: {sku}")
        if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1 or qty > 10000:
            raise ValueError(f"Invalid quantity for {sku}")
        seen.add(sku)
        items.append({"sku": sku, "qty": qty})

    buyer_class = official_buyers.BUYERS[persona]
    sellable = [(store[item["sku"]], min(item["qty"], store[item["sku"]]["stock"])) for item in items]
    top = sum(row["price"] * qty for row, qty in sellable)
    floor = sum(official_harness.floor_price(row, policy) * qty for row, qty in sellable) / top if top else 1.0
    if rng.random() < buyer_class.feasible:
        reservation = floor + rng.uniform(*buyer_class.zone) * (1 - floor)
    else:
        reservation = floor * rng.uniform(0.8, 0.97)
    anchor = reservation * rng.uniform(0.92, 0.98) if buyer_class.anchor is None else min(reservation, rng.uniform(*buyer_class.anchor))
    return {
        "id": f"custom-{seed}-{persona}",
        "buyer": persona,
        "items": items,
        "reservation": round(reservation, 4),
        "anchor": round(anchor, 4),
        "deadline": buyer_class.deadline,
        "exponent": buyer_class.exponent,
        "stubborn": rng.random() < buyer_class.stubborn,
        "seed": rng.randrange(10**9),
    }


def play_one(store: dict, policy: dict, scenario: dict) -> dict:
    persona = scenario["buyer"]
    buyer_cls = official_buyers.BUYERS[persona]
    buyer = buyer_cls(scenario, store, random.Random(scenario["seed"]))
    seller = OfficialSeller(store, policy)
    result = official_harness.run_negotiation(seller, buyer, store, policy, scenario["id"])
    scored = official_evaluate.score_one(result, scenario, store, policy)
    public_scenario = {
        "id": scenario["id"],
        "buyer": persona,
        "items": scenario["items"],
        "seed": scenario["seed"],
        "deadline": scenario["deadline"],
    }
    return {
        "scenario": public_scenario,
        "score": scored,
        "result": result,
    }


def benchmark(store: dict, policy: dict, n: int = 210, seed: int = 0, workers: int = 1) -> dict:
    scenarios = official_buyers.make_scenarios(store, policy, n, seed)
    agent_rows, agent_transcripts, agent_times = official_evaluate.run(
        OfficialSeller, scenarios, official_buyers.BUYERS, store, policy, workers
    )
    baseline_rows, baseline_transcripts, baseline_times = official_evaluate.run(
        BaselineSeller, scenarios, official_buyers.BUYERS, store, policy, workers
    )
    agent_summary = official_evaluate.summarise(agent_rows)
    baseline_summary = official_evaluate.summarise(baseline_rows)
    by_buyer: dict[str, dict] = {}
    for buyer_name in official_buyers.BUYERS:
        a_rows = [row for row in agent_rows if row["buyer"] == buyer_name]
        b_rows = [row for row in baseline_rows if row["buyer"] == buyer_name]
        if a_rows:
            by_buyer[buyer_name] = {
                "agentx": official_evaluate.summarise(a_rows),
                "baseline": official_evaluate.summarise(b_rows),
            }
    return {
        "dataset": "Techfest Challenge 2 public development starter kit",
        "hidden_evaluation": False,
        "n": n,
        "seed": seed,
        "agentx": agent_summary,
        "baseline": baseline_summary,
        "score_delta": round(agent_summary["score"] - baseline_summary["score"], 2),
        "by_buyer": by_buyer,
        "agentx_rows": agent_rows,
        "baseline_rows": baseline_rows,
        "sample_transcripts": [
            {"scenario": scenarios[i], "agentx": agent_transcripts[i]["transcript"],
             "baseline": baseline_transcripts[i]["transcript"]}
            for i in range(min(6, len(scenarios)))
        ],
        "latency_ms_per_turn": round(1000 * (sum(agent_times) / len(agent_times)), 3) if agent_times else 0,
    }


def agentic_benchmark(store: dict, policy: dict, n: int = 9, seed: int = 17, workers: int = 1) -> dict:
    if n > 18:
        raise ValueError("Groq buyer stress tests are limited to 18 scenarios per run to control API usage.")
    if not __import__("os").getenv("GROQ_API_KEY", "").strip():
        raise ValueError("Set GROQ_API_KEY on the server to run Groq buyer-agent stress tests.")
    spec = importlib.util.spec_from_file_location("agentx_agentic_buyers", OFFICIAL_DIR / "agentic_buyers.py")
    if spec is None or spec.loader is None:
        raise RuntimeError("Agentic buyer module is unavailable.")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    buyer_classes = module.BUYERS
    scenarios = official_buyers.make_scenarios(store, policy, n, seed, buyer_classes)
    agent_rows, agent_transcripts, agent_times = official_evaluate.run(
        OfficialSeller, scenarios, buyer_classes, store, policy, workers
    )
    base_rows, _, _ = official_evaluate.run(BaselineSeller, scenarios, buyer_classes, store, policy, workers)
    a_summary = official_evaluate.summarise(agent_rows)
    b_summary = official_evaluate.summarise(base_rows)
    return {
        "dataset": "AgentX Groq-powered LLM buyer stress suite",
        "hidden_evaluation": False,
        "n": n,
        "seed": seed,
        "agentx": a_summary,
        "baseline": b_summary,
        "score_delta": round(a_summary["score"] - b_summary["score"], 2),
        "by_buyer": {
            name: {
                "agentx": official_evaluate.summarise([row for row in agent_rows if row["buyer"] == name]),
                "baseline": official_evaluate.summarise([row for row in base_rows if row["buyer"] == name]),
            }
            for name in buyer_classes
        },
        "agentx_rows": agent_rows,
        "sample_transcripts": [
            {"scenario": scenarios[i], "agentx": agent_transcripts[i]["transcript"]}
            for i in range(min(6, len(scenarios)))
        ],
        "latency_ms_per_turn": round(1000 * sum(agent_times) / len(agent_times), 3) if agent_times else 0,
    }
