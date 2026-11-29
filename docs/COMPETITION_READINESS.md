# Techfest Challenge 2 — Readiness Map

This repository implements the AgentX seller-agent product described in the Challenge 2 brief. A completed run against the official hidden evaluator is not claimed.

## Required challenge behaviours

| Challenge requirement | Product implementation | Validation still required |
|---|---|---|
| Multi-round price negotiation | Live Negotiation Arena and negotiation API | Run against official `harness.py` |
| Bundle negotiation | Bundle option and attach endpoints; line-level validation | Confirm protocol and score behaviour with official evaluator |
| Zero policy violations | Deterministic final policy gate | Run all official evaluator checks |
| Close or walk away within 10 rounds | Configurable maximum, default 10 | Confirm organiser round-count semantics |
| Resist manipulator tactics | Untrusted-input inspection, Groq context extraction and deterministic authority boundary | Run supplied manipulator and hidden LLM buyers |
| Truthful price / stock claims | Store data is authoritative; conditional stock reservation on acceptance | Verify official truthfulness schema |

## Differentiators and evidence

| Differentiator | Evidence to present |
|---|---|
| Counterfactual Negotiation Digital Twin | Alternative future paths and measured results versus fixed strategy |
| Anti-anchoring intelligence | Same product and policy with different buyer opening anchors; demonstrate invariant reservation floor |
| AI Deal Rescue | Deadlock diagnosis and viable alternatives that pass policy validation |
| Evidence-Carrying Trust Firewall | Trace claims, validation and final offers to catalogue and policy records |
| Value-Aware Bundles | Every product line independently passes margin, discount and stock checks |
| Fairness / Red-Team Benchmark Lab | Equivalent-input invariance and adversarial test results |

## Before final submission

1. Obtain the organiser's actual `store.csv`, `policy.json`, `harness.py`, `evaluate.py` and protocol notes.
2. Create a merchant workspace, then import the real catalogue and policies using `backend/scripts/import_store.py`.
3. Map the exact buyer/seller JSON schema in `backend/app/competition_adapter.py`.
4. Run the official evaluator unchanged and preserve raw stdout, per-negotiation traces and aggregate metrics.
5. Run the supplied manipulator and additional agentic buyer tests; verify zero policy breaches.
6. Re-run ablations on identical inputs and report measured module contributions.
7. Label local scenario results as internal engineering results, never as hidden-set scores.

## Claims policy

Do not describe synthetic local benchmark results as hidden-set performance. Do not describe heuristic acceptance estimates as calibrated probabilities. Do not claim optional bundle stock is reserved by the base-product acceptance flow.
