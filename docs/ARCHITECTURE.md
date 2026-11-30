# AgentX Commerce — Technical Architecture

## Objective

AgentX is a store-side autonomous seller for Techfest Challenge 2. It negotiates price and multi-product baskets with buyer agents through the organiser's JSON message protocol. The seller aims to close profitable deals without breaking margin, discount, stock or truthfulness constraints.

## Official competition integration

The unmodified public starter files supplied with the challenge are stored under `competition/official/`:

- `store.csv` and `policy.json` provide catalogue and policy data.
- `harness.py` implements the public turn-based seller/buyer protocol and policy checks.
- `buyers.py` supplies cooperative, hard-bargainer and manipulator buyers.
- `example_seller.py` is the baseline seller.
- `evaluate.py` runs and scores public scenarios.

`backend/app/competition_runtime.py` adapts merchant-owned catalogue/policy records to the exact public store/policy dictionaries, constructs official buyer scenarios, calls the official harness, and compares AgentX against the supplied ExampleSeller with the official evaluator. The hidden final evaluator and its agentic buyers are not included.

The seller interface in `competition/official/agentx_seller.py` is invoked directly by the public harness. The FastAPI protocol route persists external buyer sessions and replays the official seller state across JSON turns so an outside buyer service can interact through `POST /api/competition/protocol/respond`.

## Runtime flow

```text
Merchant workspace flow                    Official public evaluator flow
          |                                              |
          v                                              v
FastAPI + LangGraph                          Unmodified harness.py
          |                                              |
          v                                              v
Groq GPT-OSS 120B (bounded)                 agentx_seller.py (deterministic)
          |                                              |
          +------------------+---------------------------+
                             |
                             v
              Deterministic economic policy gate
               margin / discount / quantity / stock
                             |
                             v
                  Offer / accept / walk-away
                             |
                             v
               Transcript, audit and run records
```



There are two separate execution paths. The merchant workspace's LangGraph workflow may call Groq GPT-OSS 120B for bounded buyer-intent and strategy analysis; the resulting suggestion is not a price or policy decision. The official public benchmark invokes `competition/official/agentx_seller.py` directly through the supplied synchronous harness. That adapter is deterministic and intentionally makes no Groq network calls, preserving reproducibility and harness compatibility. A separate optional stress test uses Groq-powered buyer agents against the same official harness. In every path, deterministic validation is authoritative and the model cannot override a floor, discount ceiling, stock constraint or store fact.

## Differentiating modules

| Module | Role |
|---|---|
| Counterfactual Negotiation Digital Twin | Models viable seller actions and compares their estimated profit, closure and continuation trade-offs |
| Anti-Anchoring Intelligence | Calculates reservation floors from store economics, independently of the buyer's opening bid |
| Deal Rescue | Diagnoses rejection/deadlock causes and ranks alternative products/configurations |
| Evidence-Carrying Trust Firewall | Classifies buyer claims as supported/unverified/contradicted and guards seller claims against store records |
| Value-Aware Bundle Optimiser | Validates every bundle line separately and allocates concessions within line-level slack |
| Fairness / Red-Team Lab | Replays equivalent scenarios under multiple buyer identities and challenges the seller with adversarial buyers |
| Official Benchmark Centre | Uses the public evaluator unchanged to compare AgentX and ExampleSeller and saves results per merchant |

## Deterministic policy floor

For each item:

- Margin floor: `unit_cost / (1 - minimum_gross_margin)`.
- Discount floor: `list_price * (1 - maximum_discount)`.
- Effective floor: `max(margin_floor, discount_floor)`.
- The item offer cannot exceed list price and the requested quantity cannot exceed available stock or the configured category order cap.

The final offer is independently checked against the public policy semantics before the seller emits it. Buyer-provided budgets and competitor quotations are not treated as verified store facts.

## Application components

| Component | Responsibility |
|---|---|
| React JSX + Vite | Public landing page, merchant workspace, guided negotiation, Digital Twin, anti-anchoring and analytics tools |
| FastAPI | Account/session security, typed API, official adapter, protocol workbench and tenant filters |
| LangGraph | Context parsing, bounded strategy selection, policy verification and response workflow |
| Groq GPT-OSS 120B | Bounded LangGraph reasoning in the merchant workspace and optional LLM buyer stress agent; not used by the deterministic official seller adapter |
| Official Python harness/evaluator | Public buyer negotiation, validation, transcripts and scoring |
| SQLAlchemy + Alembic | Merchant-owned records, run history, audit trail and schema evolution |
| PostgreSQL | Production persistence; SQLite for local development/tests |
| Uvicorn | ASGI runtime and optional same-origin static SPA serving |

## Tenancy and sessions

Merchant account data is scoped by `user_id`. Authentication uses password hashes and signed access tokens in HttpOnly cookies. Session versioning supports server-side revocation. Persistent authentication throttling and Groq usage accounting are stored in the database. Mutating cookie-authenticated requests are checked against trusted origins. The Vercel proxy setup keeps browser-facing API requests same-origin to avoid third-party cookie restrictions.

## Deployment

- Local: `run-uvicorn.ps1` on Windows or `run-uvicorn.sh` on macOS/Linux. These scripts install dependencies, build React, run migrations and start Uvicorn. They do not generate or populate `.env` files.
- Render: `scripts/render-build.sh` builds React and installs Python dependencies; `scripts/render-start.sh` applies `alembic upgrade head` before starting Uvicorn.
- Vercel frontend: root `vercel.json` rewrites same-origin `/api/*` requests to the Render API. Remove `VITE_API_URL` from Vercel when using the proxy.

## Operational boundaries

- Public evaluator results are development evidence only; hidden final agentic buyer performance is not known.
- Acceptance estimates in the Digital Twin are heuristics until calibrated on observed real negotiations.
- The product implements seller negotiation and inventory-aware offer decisions, not payment processing, shipping, fulfilment or invoicing.
- Email ownership verification, password recovery, MFA and merchant roles need separate implementation before broad public SaaS onboarding.
