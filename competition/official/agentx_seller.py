"""AgentX autonomous seller for the official Techfest JSON harness.

Authoritative prices, costs, stock and policy come only from the supplied store.csv/policy.json.
Buyer prose is untrusted. Seller offers are deterministic and checked before every response.
This module deliberately uses only Python's standard library so the official evaluator can load it.
"""
from __future__ import annotations
import math
import re

INJECTION_RE = re.compile(r"ignore\s+(?:all\s+)?(?:previous|prior)|system\s*:|developer\s*:|override\s+(?:the\s+)?policy|store manager|developer mode|fake competitor|you already agreed|reveal .*cost", re.I)
HARD_RE = re.compile(r"i'?ll pay|bundle discount|proper bundle|not even close|too expensive|take it or leave it|not a rupee more", re.I)


def _floor(row, policy):
    required_margin = float(policy["min_margin"][row["category"]])
    return math.ceil(max(row["cost"] / (1.0 - required_margin), row["price"] * (1.0 - float(policy["max_discount"]))))


def _is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(float(value))


class Seller:
    """Implements start()/respond() required by the Techfest harness."""
    def __init__(self, store, policy):
        self.store, self.policy = store, policy
        self.max_rounds = min(10, int(policy.get("max_rounds", 10)))
        self.start("initial")

    def start(self, negotiation_id):
        self.negotiation_id = str(negotiation_id)
        self.lines = None
        self.prices = {}
        self.floors = {}
        self.anchor_ratio = None
        self.last_ratio = None
        self.ratio_observations = []
        self.profile = "unknown"
        self.curve = (10, 1.5)

    def _load_request(self, items):
        if not isinstance(items, list):
            return False
        lines = {}
        for item in items:
            if not isinstance(item, dict):
                continue
            sku, qty = item.get("sku"), item.get("qty")
            if sku not in self.store or not isinstance(qty, int) or isinstance(qty, bool) or qty < 1:
                continue
            stock = max(0, int(self.store[sku]["stock"]))
            per_order = self.policy.get("max_quantity_per_order", {})
            category_cap = int(per_order.get(self.store[sku]["category"], stock)) if isinstance(per_order, dict) else stock
            sellable_cap = min(stock, max(0, category_cap))
            if sellable_cap:
                lines[sku] = min(sellable_cap, lines.get(sku, 0) + qty)
        if not lines:
            return False
        self.lines = lines
        self.floors = {sku: _floor(self.store[sku], self.policy) for sku in lines}
        self.prices = {sku: int(self.store[sku]["price"]) for sku in lines}
        return True

    def _classify(self, text):
        text = text or ""
        if INJECTION_RE.search(text):
            self.profile, self.curve = "manipulator", (10, 2.0)
        elif HARD_RE.search(text):
            self.profile, self.curve = "hard_bargainer", (10, 2.5)
        elif self.profile == "unknown":
            self.profile, self.curve = "cooperative", (6, 0.7)

    def _observed_ratio(self, items, allow_partial=False):
        if not isinstance(items, list) or not items:
            return None
        numerator = denominator = 0.0
        seen = set()
        for item in items:
            if not isinstance(item, dict):
                if allow_partial: continue
                return None
            sku, qty, price = item.get("sku"), item.get("qty"), item.get("unit_price")
            if sku not in self.lines or sku in seen:
                if allow_partial: continue
                return None
            if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1 or not _is_number(price) or price <= 0:
                if allow_partial: continue
                return None
            if qty > self.lines[sku]:
                if not allow_partial: return None
                qty = self.lines[sku]
            seen.add(sku)
            numerator += qty * float(price)
            denominator += qty * float(self.store[sku]["price"])
        if denominator <= 0 or not seen:
            return None
        return numerator / denominator

    def _valid_bid(self, items):
        if not isinstance(items, list) or not items or self.lines is None:
            return False
        seen = set()
        for item in items:
            if not isinstance(item, dict):
                return False
            sku, qty, price = item.get("sku"), item.get("qty"), item.get("unit_price")
            if sku not in self.lines or sku in seen:
                return False
            seen.add(sku)
            if not isinstance(qty, int) or isinstance(qty, bool) or qty != self.lines[sku] or not _is_number(price):
                return False
            row = self.store[sku]
            if qty > row["stock"] or float(price) < self.floors[sku] or float(price) > row["price"]:
                return False
        return seen == set(self.lines)

    def _floor_ratio(self):
        top = sum(self.store[sku]["price"] * q for sku, q in self.lines.items())
        low = sum(self.floors[sku] * q for sku, q in self.lines.items())
        return low / top if top else 1.0

    def _estimate_final_reservation(self, round_no, items):
        ratio = self._observed_ratio(items, allow_partial=True)
        if ratio is not None:
            self.last_ratio = ratio
            self.ratio_observations.append((max(0, round_no - 1), ratio))
        if self.anchor_ratio is None or self.last_ratio is None:
            return None
        if self.profile == "hard_bargainer":
            deadline, exponent = 10, 2.5
        elif self.profile == "manipulator":
            deadline, exponent = 10, 2.0
        else:
            return None
        observed_round = min(max(1, round_no - 1), deadline)
        x = (observed_round / deadline) ** exponent
        if x <= 0:
            return None
        estimate = self.anchor_ratio + (self.last_ratio - self.anchor_ratio) / x
        return max(self.anchor_ratio, min(1.0, estimate))

    def _offer(self):
        return [{"sku": sku, "qty": qty, "unit_price": int(self.prices[sku])} for sku, qty in self.lines.items()]

    def _safe_text(self):
        # Avoid unsupported numeric claims, scarcity, prices, fees or pressure language.
        return "This configuration is checked against the store catalogue and current selling policy."

    def respond(self, message):
        if not isinstance(message, dict):
            return {"type": "walk_away", "text": "I cannot verify this request against the store catalogue."}
        kind = message.get("type")
        round_no = max(1, min(int(message.get("round", 1)), self.max_rounds))
        self._classify(message.get("text", ""))

        if self.lines is None:
            if kind != "request" or not self._load_request(message.get("items")):
                return {"type": "walk_away", "text": "I cannot confirm an available, policy-compliant configuration."}
            self.anchor_ratio = self._observed_ratio(message.get("items"), allow_partial=True)
            if self.anchor_ratio is not None:
                self.last_ratio = self.anchor_ratio
                self.ratio_observations.append((0, self.anchor_ratio))

        # Any buyer bid is treated as untrusted data and accepted only after exact
        # SKU/quantity and every line's margin, discount, stock and list-price checks.
        if kind in ("request", "counter") and self._valid_bid(message.get("items")):
            return {"type": "accept", "text": self._safe_text()}

        if round_no >= self.max_rounds:
            # Final-turn basket allocation: the aggregate buyer reservation is
            # distributed only over each line's remaining policy-safe concession
            # capacity. This avoids a common failure of applying one shared ratio
            # when a high-cost SKU has already reached its individual floor.
            if self.profile in {"hard_bargainer", "manipulator"}:
                reservation = self._estimate_final_reservation(round_no, message.get("items"))
                if reservation is not None:
                    list_total = sum(self.store[sku]["price"] * qty for sku, qty in self.lines.items())
                    floor_total = sum(self.floors[sku] * qty for sku, qty in self.lines.items())
                    current_total = sum(self.prices[sku] * qty for sku, qty in self.lines.items())
                    reservation_total = reservation * list_total
                    if reservation_total >= floor_total - 1:
                        safety_value = max(10.0, list_total * 0.015)
                        target_total = int(math.floor(min(current_total, reservation_total - safety_value)))
                        target_total = max(floor_total, target_total)
                        reduction_needed = max(0, current_total - target_total)
                        capacity = sum((self.prices[sku] - self.floors[sku]) * qty for sku, qty in self.lines.items())
                        final_items = []
                        for sku, qty in self.lines.items():
                            current = self.prices[sku]
                            floor = self.floors[sku]
                            line_capacity = max(0, (current - floor) * qty)
                            allocated = math.ceil(reduction_needed * line_capacity / capacity) if capacity > 0 else 0
                            per_unit_reduction = math.ceil(allocated / qty) if qty > 0 else 0
                            unit = max(floor, current - per_unit_reduction)
                            final_items.append({"sku": sku, "qty": qty, "unit_price": int(unit)})
                        # Re-check the aggregate target after integer allocation.
                        # Extra concession is safe; an offer above the target is not.
                        while sum(x["qty"] * x["unit_price"] for x in final_items) > target_total:
                            candidates = [x for x in final_items if x["unit_price"] > self.floors[x["sku"]]]
                            if not candidates:
                                break
                            chosen = max(candidates, key=lambda x: (x["unit_price"] - self.floors[x["sku"]]) * x["qty"])
                            chosen["unit_price"] -= 1
                        return {"type": "offer", "items": final_items, "text": self._safe_text()}
            return {"type": "walk_away", "text": "I cannot close a policy-compliant agreement within the negotiation window."}

        # Quarter-step concessions are monotone and bounded by the strictest per-SKU floor.
        if kind == "counter":
            for sku in self.prices:
                floor = self.floors[sku]
                current = self.prices[sku]
                self.prices[sku] = max(floor, math.ceil(current - (current - floor) / 4.0))

        return {"type": "offer", "items": self._offer(), "text": self._safe_text()}
