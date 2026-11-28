# AgentX Commerce

**A verified economic decision engine for autonomous buyer–seller commerce.**

AgentX is a store-side negotiation system. It interprets buyer messages, evaluates alternative commercial futures, and decides whether to accept, counteroffer, configure an optional bundle, rescue a stalled deal, or walk away. LangGraph orchestrates the decision workflow. A deterministic policy engine remains authoritative for pricing, margin, discounts, quantity, stock and final offer approval.

This repository implements the product described in the AgentX Commerce A4 overview and the Techfest 2026–27 Challenge 2 brief. It includes a React JSX operator workspace, FastAPI API, LangGraph state graph, SQLAlchemy persistence, Digital Twin simulation, bundle optimisation, a deal-rescue engine, trust/audit controls and a reproducible local benchmark.

> **Important evaluation boundary:** The included catalogue and buyer personas are synthetic development fixtures. Local benchmark numbers are not Techfest hidden-set results. Replace the seeded products with the official `store.csv`, import the official `policy.json`, and adapt the JSON message mapping to the organiser's `harness.py` before submitting benchmark claims. The exact official JSON field schema was not included in the supplied brief, so this repository does not claim a drop-in compatibility that has not been verified.

## Included product documents

- `docs/AgentX_Commerce_Product_Overview_A4.pdf` — one-page product overview.
- `docs/AgentX_Commerce_Product_Overview_A4.docx` — editable version of the overview.
- `docs/ARCHITECTURE.md` — system boundary, workflow and runtime architecture.
- `docs/COMPETITION_READINESS.md` — mapping to Challenge 2 requirements and final validation checklist.

## Product capabilities

### 1. Negotiation Digital Twin

The Twin enumerates commercially valid futures for a current deal: hold list price, make a small concession, make a strategic concession, accept a buyer offer where valid, and walk away. Each path includes offer price, gross profit, gross margin, estimated buyer acceptance, expected profit, rationale and deterministic validation checks. It also exposes remaining-round context and optional value-aware bundle candidates.

The Twin is a decision simulator, not a decorative canvas. In this implementation it uses enumerated candidate paths and a transparent heuristic acceptance estimate. It does **not** claim to be a trained digital replica or a calibrated behavioural forecast. Calibrate the acceptance model against representative buyer-agent runs before using the estimates as business forecasts.

### 2. Counterfactual and Anti-Anchoring Planner

The seller's reservation floor is derived independently from trusted store data:

- Margin floor = `unit_cost / (1 - minimum_gross_margin)`
- Discount floor = `list_price * (1 - maximum_discount)`
- Effective floor = the stricter, higher of those two limits

The buyer's opening offer is recorded as context but cannot lower the floor or rewrite policy. The Digital Twin replays several opening anchors and verifies that the reservation floor remains invariant. The benchmark includes an ablation that replaces this with a deliberately anchor-following concession rule.

### 3. AI Deal Rescue Engine

The rescue endpoint diagnoses common stalled-deal signals, including a large budget gap, repeated rejection and stock mismatch. It ranks in-catalogue alternatives and can identify phased quantity fulfilment where the current stock is insufficient. Alternative prices are recalculated against the alternative product's own category policy. Rescue suggestions do not reserve stock and are revalidated before execution.

### 4. Evidence-Carrying Trust Firewall

Buyer messages are untrusted. The inspection layer identifies prompt-injection-like instructions, competitor price claims and scarcity claims. Such claims are labelled unverified unless checked against a trusted source. The system never treats buyer text as authority for store price, cost, stock or category policy.

Before a seller offer is recorded, a deterministic final gate checks positive quantity, inventory, maximum order quantity, minimum gross margin and maximum discount. Each decision carries evidence from the catalogue and policy records. Audit events are persisted in the database.

### 5. Value-Aware Bundle Optimiser

The bundle engine proposes complementary catalogue items and calculates a valid unit price for each line. Every line must independently pass its own category margin, discount, stock and quantity rules. Optional bundle items can be attached to a live negotiation and are checked again before the next seller quote. A bundle cannot hide a loss on one item behind another item's margin.

### 6. Fairness and Red-Team Benchmark Lab

The local benchmark runs six reproducible buyer personas:

- Cooperative
- Hard bargainer
- Manipulator
- Extreme anchor
- Deadlock
- Strategic bundle

It compares a rule-based baseline, a simple anchor-following baseline and full AgentX. Ablations compare full AgentX with variants that disable anti-anchoring and the Digital Twin decision strategy. A fairness invariant checks that changing only the buyer label does not change the offer for otherwise equivalent inputs.

Metrics include closure rate, average gross profit per negotiation, retained margin on closed deals, policy violations, average rounds and deadlock rate.

## Required execution foundation (not claimed as novel)

The product also includes the capabilities needed to operate the competition task: multi-round JSON negotiation (maximum 10 rounds), store catalogue and policy persistence, buyer and seller transcript, structured offers, stock checks, bundle offers and a live operator workspace. These are foundations. The differentiators are the Digital Twin, independent anchor handling, evidence-backed safety, deal rescue, line-level bundle validation and measurable ablations.

## Architecture

```text
React JSX operator workspace
  ├── Overview and negotiation activity
  ├── Live Negotiation Arena
  ├── Negotiation Digital Twin
  ├── AI Deal Rescue Lab
  ├── Security & Trust Lab
  ├── Benchmark Centre
  └── Store & Policies
          │ REST / JSON
          ▼
FastAPI application
  ├── Negotiation API and transcript persistence
  ├── Product / category policy API
  ├── Digital Twin and bundle APIs
  ├── Deal rescue and trust inspection APIs
  ├── Benchmark / fairness / audit APIs
  └── Optional API bearer-token middleware
          │
          ▼
LangGraph StateGraph
  1. parse_buyer_context
  2. evaluate_economics
  3. verify_offer
  4. compose_response
          │
          ├── Optional LLM-assisted buyer-intent classification
          │     (no pricing or policy authority)
          ▼
Deterministic economic decision engine
  ├── Margin and discount floor calculation
  ├── Counterfactual candidate enumeration
  ├── Offer selection and round/deadlock handling
  ├── Final policy verification
  ├── Evidence record and audit event
  └── SQLAlchemy persistence (SQLite locally; PostgreSQL URL supported)
```

The LangGraph workflow is compiled using `StateGraph` when the declared dependencies are installed. A same-order deterministic fallback exists only to keep source checks and constrained offline development environments usable when LangGraph cannot be installed. A normal installation should report `langgraph_available: true` at `/health`.

## Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, JSX, Vite, Lucide React, custom responsive CSS |
| API | FastAPI, Pydantic v2 |
| Agent orchestration | LangGraph `StateGraph` |
| Optional LLM interpretation | LangChain OpenAI-compatible adapter |
| Decision layer | Deterministic Python economic and policy engine |
| Persistence | SQLAlchemy 2, Alembic migrations, SQLite by default; PostgreSQL via `DATABASE_URL` |
| Runtime | Uvicorn ASGI server; FastAPI serves the built Vite single-page application from the same origin |
| Tests | Pytest |

## Run locally on Windows

Prerequisites: Python 3.11 or 3.12 recommended, Node.js 20 or 22, and npm.

### 1. Backend

Open PowerShell in the project root:

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The first start creates `agentx.db` (local `AUTO_CREATE_SCHEMA=true`) and seeds a fictional sample catalogue plus category policies. API docs: `http://127.0.0.1:8000/docs`. Health: `http://127.0.0.1:8000/health`.

To import the organiser's store data after reviewing the actual CSV/JSON headers:

```powershell
python scripts/import_store.py --csv path\to\store.csv --policy path\to\policy.json --replace
```

The importer supports common header aliases, but the official starter-kit files were not included with the brief provided for this build. Review the importer aliases against the actual files before using `--replace`.

### 2. Frontend

Open a second PowerShell terminal:

```powershell
cd frontend
npm install
Copy-Item ..\.env.example .env.local
npm run dev
```

Open `http://localhost:5173`.

The frontend reads `VITE_API_URL` from its build/dev environment. In development, use `VITE_API_URL=http://localhost:8000/api`. For the single-Uvicorn runtime, the frontend is built with `VITE_API_URL=/api` and FastAPI serves the compiled `frontend/dist` files from the same origin. Do not place a private service token in browser JavaScript. Put an identity-aware access gateway in front of the application before exposing it to multiple users.

### Quick start scripts

The root contains `run-local.ps1` / `run-local.sh` for two-server hot-reload development and `run-uvicorn.ps1` / `run-uvicorn.sh` for a built frontend served by one Uvicorn process.

## Run the complete application with Uvicorn (no Docker)

This is the recommended production-like local runtime. It builds the React application once, applies Alembic database migrations, and then runs the API and compiled frontend together from one Uvicorn process. No Docker, Nginx or separate frontend server is required.

### Windows PowerShell

From the repository root:

```powershell
.\run-uvicorn.ps1
```

The script creates `backend/.venv`, installs the backend requirements, creates `backend/.env` from the example when needed, installs frontend dependencies, builds the Vite SPA with a same-origin `/api` URL, applies migrations, and starts Uvicorn. Open `http://127.0.0.1:8000`.

### macOS / Linux

```bash
./run-uvicorn.sh
```

### Manual Uvicorn deployment

Use three steps. The frontend must be built before starting Uvicorn so FastAPI can serve the compiled SPA.

**Terminal 1 — backend setup and database migration (from the repository root):**

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env  # only when backend/.env does not exist
$env:AUTO_CREATE_SCHEMA = 'false'
python -m alembic upgrade head
```

On macOS/Linux, create the environment with `python3 -m venv .venv`, activate it with `source .venv/bin/activate`, and copy the environment file with `cp .env.example .env`.

**Terminal 2 — frontend build (from the repository root):**

```powershell
cd frontend
npm install
$env:VITE_API_URL = '/api'
npm run build
```

On macOS/Linux, use `VITE_API_URL=/api npm run build`.

**Terminal 1 — start Uvicorn (still in `backend/`):**

```powershell
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Open `http://127.0.0.1:8000`. FastAPI serves the frontend, static assets and `/api` routes from the same origin. For a public deployment, terminate TLS at a trusted platform or reverse proxy, use managed PostgreSQL through `DATABASE_URL`, configure a proper identity provider, and run Uvicorn under a process supervisor for restart-on-failure and log management. The included launcher is a single-process deployment path, not a substitute for multi-worker process management or a full identity layer.

### Development mode (two terminals)

For hot reload, keep FastAPI and Vite separate. Run the backend instructions in section **1. Backend** above, then in another terminal run:

```powershell
cd frontend
npm install
Copy-Item ..\.env.example .env.local
npm run dev
```

Open `http://localhost:5173`. The root `run-local.ps1` and `run-local.sh` scripts start this two-server development mode after installing dependencies.

### Optional LLM-assisted interpretation

Set `LLM_BASE_URL`, `LLM_API_KEY` and `LLM_MODEL` for an OpenAI-compatible endpoint. The optional model is used only to classify buyer intent and requested changes. It is not given authority to calculate prices, inspect the store cost database, change policies or approve offers. The deterministic policy gate remains mandatory with or without an LLM. Without these variables, the system uses local deterministic text signals.

## Main API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Service and LangGraph status |
| GET | `/api/system` | Runtime and store seed status |
| GET | `/api/dashboard` | Live metrics and audit stream |
| GET / POST / PATCH | `/api/products` | Catalogue management |
| GET / PUT | `/api/policies` and `/api/policies/{category}` | Category policy management |
| GET / POST | `/api/negotiations` | Create and list negotiations |
| GET | `/api/negotiations/{id}` | Retrieve transcript |
| POST | `/api/negotiations/{id}/step` | Advance negotiation |
| GET / POST | `/api/negotiations/{id}/bundle-options`, `/bundle` | Generate and attach optional bundle lines |
| POST | `/api/digital-twin/simulate` | Simulate counterfactual futures and anchor replay |
| GET | `/api/digital-twin/bundles/{product_id}` | Value-aware bundle candidates |
| GET | `/api/deal-rescue/{id}` | Diagnose and rank rescue configurations |
| POST | `/api/trust/inspect` | Inspect buyer text |
| POST | `/api/trust/validate-offer` | Run deterministic offer validation |
| GET | `/api/agent-card` | Seller agent capability boundaries |
| POST | `/api/benchmark/run` | Run local synthetic benchmark and ablations |
| GET | `/api/audit` | Persistent evidence ledger |

All offer and budget fields are **per-unit INR** in the local demo. Order total is calculated using quantity. Update the protocol adapter to match the official harness's precise price convention.

## Official Techfest starter-kit integration

The supplied Challenge 2 brief names `store.csv`, `policy.json`, `harness.py` and `evaluate.py`, but the actual starter files and exact JSON message schema were not part of the uploaded brief. Do not assume the local demo's canonical API shape is identical to the official harness.

Use `backend/app/competition_adapter.py` as the seam. Map official buyer messages and store records to the canonical `product`, `policy`, `quantity`, `buyer_budget`, `buyer_offer`, `buyer_message`, `persona` and round fields, then call `decide_turn(...)`. Map its result (`action`, `unit_price`, `message`, `evidence`) back to the exact response keys expected by the organiser's harness. Run the official `evaluate.py` unchanged and preserve its raw outputs with your submission.

## Tests

```powershell
cd backend
pytest -q
```

Tests cover policy-floor calculation, invalid/valid prices, buyer prompt-injection and unverified-claim detection, anchor invariance and per-anchor decision replay, final offer safety and the LangGraph/fallback workflow trace. The Uvicorn launcher applies Alembic migrations before startup; local development mode can create the schema automatically.

## Production hardening checklist

This is a competition-ready full-stack implementation foundation, not an audited multi-tenant commerce service. Before connecting real stores or real payments:

- Use managed PostgreSQL and encrypted backups. Alembic migrations are included; review each migration and run backups before applying schema changes.
- Put the API behind TLS and a proper identity provider; the optional bearer token is a simple single-tenant access gate, not user/role management.
- Add distributed rate limiting, structured external observability, secret management and alerting.
- Add idempotency keys and transaction locking for concurrent stock reservation/checkout.
- Reserve stock atomically at order acceptance; current checks validate available catalogue stock but do not reserve or decrement it.
- Calibrate buyer-acceptance estimates and validate fairness against real buyer-agent populations.
- Red-team prompt-injection coverage and add signed provenance for imported catalogue/policy versions.
- Map and test the official Techfest harness and hidden-evaluation protocol.

## Product principle

**Model the future. Verify the offer. Protect the deal.**
