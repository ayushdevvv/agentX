"""LangGraph negotiation orchestration with a deterministic local fallback.

In a normal installation LangGraph compiles the state graph below. The fallback is only
for constrained environments where dependencies cannot be installed; it executes the same
nodes in the same order and does not replace the LangGraph implementation in deployments.
"""
from __future__ import annotations
from typing import TypedDict, Any
from .engine import choose_decision, generate_seller_message, make_evidence
from .llm_adapter import classify_buyer_message


class NegotiationState(TypedDict, total=False):
    product: Any
    policy: Any
    quantity: int
    buyer_budget: float | None
    buyer_offer: float | None
    persona: str
    round_number: int
    previous_rejections: int
    current_seller_offer: float | None
    buyer_message: str | None
    parsed_context: dict
    decision: dict
    response: str
    evidence: dict
    trace: list[dict]


def parse_buyer_context(state: NegotiationState) -> NegotiationState:
    text = state.get("buyer_message") or ""
    lowered = text.lower()
    strategy_context = {
        "product_category": getattr(state.get("product"), "category", ""),
        "buyer_persona": state.get("persona", "cooperative"),
        "list_price": getattr(state.get("product"), "unit_price", None),
        "buyer_budget": state.get("buyer_budget"),
        "buyer_offer": state.get("buyer_offer"),
        "current_seller_offer": state.get("current_seller_offer"),
        "quantity": state.get("quantity", 1),
        "round_number": state.get("round_number", 1),
        "previous_rejections": state.get("previous_rejections", 0),
    }
    classified = classify_buyer_message(text, strategy_context) if text else {
        "model_used": False, "requested_changes": [], "intent_summary": "No buyer message supplied.",
        "preferred_action": "no_preference", "strategy_rationale": "",
    }
    return {"parsed_context": {
        "llm_interpretation": classified,
        "message_length": len(text),
        "mentions_bundle": any(x in lowered for x in ["bundle", "together", "with a", "include", "accessory"]),
        "mentions_alternative": any(x in lowered for x in ["alternative", "another product", "different model"]),
        "mentions_urgency": any(x in lowered for x in ["urgent", "today", "immediately"]),
        "buyer_text_is_untrusted": True,
        "buyer_intelligence": classified,
    }}


def evaluate_economics(state: NegotiationState) -> NegotiationState:
    p = state["product"]
    pol = state["policy"]
    decision = choose_decision(
        product=p, policy=pol, quantity=state["quantity"], budget=state.get("buyer_budget"),
        buyer_offer=state.get("buyer_offer"), persona=state.get("persona", "cooperative"),
        round_number=state.get("round_number", 1), previous_rejections=state.get("previous_rejections", 0),
        current_seller_offer=state.get("current_seller_offer"), buyer_message=state.get("buyer_message"),
    )
    # Groq can express a strategy preference, but it cannot generate a price.
    # Preferences map only to candidates calculated by the deterministic engine;
    # the selected candidate is revalidated by the final policy node.
    intelligence = state.get("parsed_context", {}).get("buyer_intelligence", {})
    preferred = intelligence.get("preferred_action", "no_preference")
    strategy_map = {
        "hold_price": "hold_current_price",
        "small_concession": "small_concession",
        "strategic_concession": "strategic_concession",
        "best_permitted_price": "best_permitted_price",
        "accept_buyer_offer": "accept_buyer_offer",
    }
    applied = False
    if preferred in strategy_map:
        target = strategy_map[preferred]
        decision_action = decision.get("action")
        can_apply_preference = (
            decision_action == "counteroffer"
            or (decision_action == "accept" and target == "accept_buyer_offer")
        )
        if not can_apply_preference:
            target = ""
        candidate = next((
            item for item in decision.get("simulations", [])
            if item.get("action") == target and item.get("policy_valid") is True
        ), None)
        if candidate:
            from .engine import validate_line
            candidate_price = float(candidate["unit_price"])
            if target == "accept_buyer_offer":
                decision["action"] = "accept"
                decision["reason"] = "Groq recommended closing at the buyer's offer; the deterministic engine independently validates the offer against store policy."
            else:
                decision["action"] = "counteroffer"
                decision["reason"] = candidate.get("rationale", "Policy-valid strategy candidate selected.")
            decision["unit_price"] = candidate_price
            decision["validation"] = validate_line(p, pol, state["quantity"], candidate_price)
            applied = decision["validation"]["passed"] is True
    decision["strategy_advisor"] = {
        "provider": intelligence.get("provider", "none"),
        "preferred_action": preferred,
        "applied": applied,
        "rationale": intelligence.get("strategy_rationale", ""),
        "authority": "advisory_only; deterministic policy gate controls final approval",
    }
    decision["buyer_intelligence"] = intelligence
    return {"decision": decision}


def verify_offer(state: NegotiationState) -> NegotiationState:
    p = state["product"]
    pol = state["policy"]
    decision = state["decision"]
    validation = decision.get("validation")
    # A last deterministic gate blocks any offer if validation is absent or failed.
    if decision.get("action") in {"accept", "counteroffer"}:
        from .engine import validate_line
        validation = validate_line(p, pol, state["quantity"], decision["unit_price"])
        decision["validation"] = validation
        if not validation["passed"]:
            decision["action"] = "walk_away"
            decision["unit_price"] = None
            decision["reason"] = "Final policy gate blocked an unsafe offer."
    trust = decision.get("trust", {})
    evidence = make_evidence(p, pol, state["quantity"], decision.get("unit_price"), trust, validation)
    evidence["strategy_advisor"] = decision.get("strategy_advisor", {
        "provider": "none", "preferred_action": "no_preference", "applied": False,
        "rationale": "", "authority": "advisory_only; deterministic policy gate controls final approval",
    })
    return {"decision": decision, "evidence": evidence}


def compose_response(state: NegotiationState) -> NegotiationState:
    d = state["decision"]
    response = generate_seller_message(d["action"], d.get("unit_price"), state["quantity"], state["product"].name, d.get("reason", ""))
    intelligence = d.get("buyer_intelligence", {})
    objection = intelligence.get("objection")
    acknowledgements = {
        "price": "I have considered your pricing concern against the store's verified commercial limits. ",
        "budget": "I have considered the budget constraint while preserving the store's approved margin and discount limits. ",
        "bundle": "I have noted the bundle request; any proposed items must pass their own stock and margin checks. ",
        "availability": "I have checked the request against the store's recorded inventory constraints. ",
    }
    if objection in acknowledgements:
        response = acknowledgements[objection] + response
    trace = [
        {"node": "parse_buyer_context", "status": "complete", "detail": (f"Groq {intelligence.get('model', 'context parser')} extracted {objection or 'buyer context'}; all buyer claims remain unverified." if intelligence.get("model_used") else "Buyer message parsed using deterministic fallback; buyer content remains untrusted.")},
        {"node": "evaluate_economics", "status": "complete", "detail": "Independent valuation and counterfactual paths calculated; model strategy advice is restricted to this candidate set."},
        {"node": "verify_offer", "status": "passed" if state["evidence"]["approval"] == "approved" else "blocked", "detail": "Deterministic policy and truth boundary applied."},
        {"node": "compose_response", "status": "complete", "detail": "Structured seller response generated."},
    ]
    return {"response": response, "trace": trace}


try:
    from langgraph.graph import StateGraph, END
    graph = StateGraph(NegotiationState)
    graph.add_node("parse_buyer_context", parse_buyer_context)
    graph.add_node("evaluate_economics", evaluate_economics)
    graph.add_node("verify_offer", verify_offer)
    graph.add_node("compose_response", compose_response)
    graph.set_entry_point("parse_buyer_context")
    graph.add_edge("parse_buyer_context", "evaluate_economics")
    graph.add_edge("evaluate_economics", "verify_offer")
    graph.add_edge("verify_offer", "compose_response")
    graph.add_edge("compose_response", END)
    compiled_graph = graph.compile()
    LANGGRAPH_AVAILABLE = True
except ImportError:  # pragma: no cover - exercised only in offline source-build environments
    compiled_graph = None
    LANGGRAPH_AVAILABLE = False


def run_negotiation_workflow(state: NegotiationState) -> NegotiationState:
    if compiled_graph is not None:
        return compiled_graph.invoke(state)
    # Same graph node sequence as an offline development fallback.
    result: NegotiationState = dict(state)
    for node in (parse_buyer_context, evaluate_economics, verify_offer, compose_response):
        result.update(node(result))
    return result
