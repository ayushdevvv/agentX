# AgentX Commerce — Technical Architecture

## Goal

Build a store-side autonomous seller agent that can negotiate with machine buyers while protecting commercial policy, inventory truth and store profitability. The system is designed around a strict trust boundary: a language model may interpret untrusted buyer language, but only deterministic application code may approve an offer.

## Runtime sequence

1. **Ingest buyer turn** — the API validates the message envelope, negotiation state, product and quantity.
2. **Parse context** — the LangGraph workflow classifies buyer intent and extracts requested changes. Buyer text is always treated as untrusted input.
3. **Establish seller valuation** — the economic engine calculates a reservation floor from the store catalogue and category policy. Buyer opening anchors do not change this floor.
4. **Simulate possible futures** — the decision engine evaluates list-price, concession, acceptance and walk-away options. The Digital Twin exposes the alternatives and their assumptions.
5. **Choose a commercial action** — the planner scores expected profit, estimated acceptance and continuation cost. Acceptance estimates are heuristic until calibrated against real agentic buyer runs.
6. **Enforce policy** — a deterministic gate independently checks price, unit economics, discount, quantity and available stock. An invalid proposal is blocked.
7. **Compose and persist** — the system generates a seller response, stores the transcript, and records decision evidence in the audit log.

## Trust boundary

```text
Untrusted buyer message / claims
              |
              v
    Intent extraction (LLM optional)
              |
              v
       Economic decision engine
              |
              v
       Deterministic policy gate  <--- authoritative store catalogue + policy
              |
        pass  |  block
              v
       Seller response + audit
```

The LLM is not given authority to set product cost, inventory, discount limits, margin floors, or final approval. The deterministic gate rechecks every seller price before it is committed to the negotiation transcript.

## Innovation modules

- **Negotiation Digital Twin:** evaluates alternative offer paths for the current deal and exposes the expected-profit / acceptance trade-off.
- **Counterfactual and anti-anchoring planner:** compares different buyer opening anchors while deriving the seller's floor exclusively from trusted store facts.
- **Deal Rescue Engine:** diagnoses a stalled negotiation and searches product substitutions, valid bundles and other feasible configurations.
- **Evidence-Carrying Trust Firewall:** inspects buyer claims and instruction-like text, validates every proposed line item, and writes evidence into the audit stream.
- **Value-Aware Bundle Optimiser:** constructs bundle options but validates each SKU independently, preventing cross-subsidy from hiding a policy breach.
- **Fairness and Red-Team Benchmark Lab:** exercises buyer personas, checks equivalent-input consistency and performs ablations of the proposed decision modules.

## Components

| Component | Responsibility |
|---|---|
| React JSX + Vite | Operator workspace and visualisation of real API results |
| FastAPI | Typed HTTP API, validation, application orchestration and OpenAPI docs |
| LangGraph | Explicit parse → evaluate → verify → compose workflow |
| Deterministic Python engine | Commercial valuation, counterfactual selection and policy approval |
| SQLAlchemy | Products, policies, negotiations, transcript and evidence persistence |
| SQLite / PostgreSQL | Local database or deployment database |
| Uvicorn | ASGI process serving FastAPI, API routes and the compiled Vite SPA |

## State and persistence

The current application stores products, category policies, negotiations, transcripts, bundle selections and audit events. The no-Docker launcher builds the frontend, applies the included Alembic migrations, and starts Uvicorn. SQLite is used by default; a managed PostgreSQL deployment is supported through `DATABASE_URL`. Local two-server developer mode can use SQLAlchemy metadata creation (`AUTO_CREATE_SCHEMA=true`); the Uvicorn launcher disables that path and relies on versioned migrations. When `frontend/dist` exists, FastAPI serves the SPA and `/assets` from the same origin as the API.

## Interfaces

The main API is documented at `/docs` when the backend is running. `backend/app/competition_adapter.py` isolates the competition protocol mapping. The Techfest brief supplied for this build described the required fields and starter files but did not include the actual `harness.py` or its exact JSON envelope. Therefore the adapter must be mapped and tested against the organiser's actual starter kit before submission.

## Operational boundaries

- The included product catalogue and buyer personas are synthetic fixtures.
- The acceptance score is an interpretable heuristic, not a calibrated prediction model.
- Local benchmark results are development-only and are not official hidden-set scores.
- Inventory is checked before an offer, but the current demo does not atomically reserve or decrement stock. Add transactional stock reservation and idempotent order execution before live commerce.
- Add identity / roles, rate limiting, secrets management, TLS, database migrations, observability, and concurrency controls before public multi-tenant deployment.
