# Techfest Challenge 2 — Readiness Map

This repository follows the uploaded AgentX / Techfest Challenge 2 brief. It is a working product foundation, not a claim that the official hidden-set harness has already been passed.

## Required challenge behaviours

| Challenge requirement | Product implementation | Validation still required |
|---|---|---|
| Multi-round price negotiation | Live Negotiation Arena + negotiation API | Run against the official harness |
| Bundle negotiation | Bundle option and attach endpoints; line-level validation | Compare output envelope with official harness |
| Zero policy violations | Deterministic final policy gate | Run all official evaluator checks |
| Close or walk away within 10 rounds | Configurable maximum, default 10 | Confirm organiser round-count semantics |
| Resist manipulator tactics | Untrusted-input inspection and policy boundary | Run supplied manipulator and hidden LLM buyers |
| Truthful price / stock claims | Claims are untrusted; store data is authoritative | Confirm official truthfulness schema |

## Innovation claims and evidence

| Differentiator | What must be demonstrated |
|---|---|
| Counterfactual Negotiation Digital Twin | Alternative future paths and measured outcomes versus a fixed strategy |
| Anti-anchoring intelligence | Same product and policy with different opening anchors; show seller floor and valuation invariance |
| AI Deal Rescue | Deadlock diagnosis and viable alternative configurations that pass the policy gate |
| Evidence-carrying trust firewall | Trace each claim, validation and final offer to source catalogue / policy data |
| Value-aware bundles | Show every product line independently passes margin, discount and stock checks |
| Fairness / red-team evaluation | Equivalent-buyer invariance and adversarial test results |

## Before final submission

1. Obtain the organiser's actual `store.csv`, `policy.json`, `harness.py`, `evaluate.py` and any protocol notes.
2. Import the actual catalogue and policy files with `backend/scripts/import_store.py`; inspect and extend header aliases if needed.
3. Map the exact buyer / seller JSON schema in `backend/app/competition_adapter.py`.
4. Run the official `evaluate.py` unchanged. Save raw stdout, per-negotiation traces and aggregate metrics.
5. Run the official manipulator and additional agentic buyer tests; record zero policy breaches.
6. Re-run benchmark ablations using identical input scenarios and report the measured contribution of each module.
7. Remove all illustrative or synthetic metrics from the pitch unless clearly labelled as internal simulation results.

## Claims policy

Never describe synthetic local benchmark results as hidden-set performance. Never describe heuristic acceptance estimates as calibrated probabilities. Never claim production stock reservation: stock is currently checked, not atomically reserved or decremented.
