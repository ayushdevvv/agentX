# AgentX Commerce — Techfest Challenge 2

**A verified economic decision engine for autonomous buyer–seller commerce.**

AgentX is a merchant-side seller agent built for Techfest 2026–27 Challenge 2, **Selling to Machines**. It negotiates price and product bundles with buyer agents through the organiser's JSON message protocol. Its core promise is to pursue profitable deals without violating merchant policy, overselling inventory, accepting below-floor prices or making unsupported claims.

The product uses React JSX, FastAPI, LangGraph, Groq `openai/gpt-oss-120b`, SQLAlchemy, Alembic and Uvicorn. In the merchant workspace, LangGraph can use Groq to interpret buyer intent and recommend bounded strategy options; deterministic seller code retains authority over every price, policy approval, stock check and final execution. The official public-evaluator adapter is deliberately deterministic so its behaviour is reproducible and compatible with the supplied synchronous harness. Groq-powered buyer agents are available as a separate adversarial stress test.

## What is included

The exact public Techfest starter kit supplied with the task is preserved in `competition/official/`:

- `store.csv` — the supplied product catalogue.
- `policy.json` — the supplied margin and discount rules.
- `harness.py` — the organiser's turn-based JSON negotiation harness.
- `buyers.py` — cooperative, hard-bargainer and manipulator public buyer bots.
- `example_seller.py` — supplied baseline seller.
- `evaluate.py` — supplied public evaluation and scoring implementation.
- `agentx_seller.py` — AgentX's seller implementation against the official interface.
- `agentic_buyers.py` — optional Groq-powered buyer agents for additional stress testing.

The original public files are not replaced by an internally invented evaluator. The application imports and runs the supplied harness and evaluator for its official public benchmark screens. The hidden final evaluation data is not included. To run the evaluator directly from the starter-kit directory: `python evaluate.py --seller agentx_seller.py --n 210 --seed 0 --workers 1`.

## Product workspace

### Public landing page

The application opens on a public product landing page. Visitors can explore the product and open account creation or sign-in from the landing page or workspace. There is no login-first splash screen.

### Official Competition Arena

- Import the supplied official catalogue and policies into a merchant workspace without overwriting existing SKUs or policies.
- Select cooperative, hard-bargainer or manipulator public buyer personas.
- Choose products, quantities and deterministic seeds.
- Run a real negotiation through the supplied public `harness.py` and `evaluate.py`.
- Inspect every buyer and seller turn, offer, bundle line, score, margin, round count and violation.
- Export a negotiation result as JSON.
- Use the stateful external JSON protocol workbench to send `request`, `counter`, `accept` and `walk_away` messages and inspect the seller's response.
- Download the seller agent card.
- Run equivalent-input fairness replays with different buyer identities.

### Official Benchmark Centre

Run the supplied evaluator against the same generated public scenarios for AgentX and the supplied ExampleSeller baseline, using the merchant workspace catalogue and category policies. Import the official starter catalogue and leave its policy values unchanged when reproducing the published public-starter results. Supported public batch sizes are 30, 60, 120 or 210 negotiations, with deterministic seed selection and worker configuration. Results include total score, score delta, closure, profit/margin, policy violations, truth violations, deadlocks and buyer-persona breakdowns. Runs are saved to the merchant workspace and can be exported.

An optional Groq-powered agentic-buyer stress test uses the same official harness and evaluator. The final Techfest evaluator uses organiser-controlled LLM buyer agents; our locally generated Groq buyer agents are supplementary stress tests, not a substitute for the hidden final evaluation.

### Negotiation Digital Twin

Enumerates valid future seller actions such as holding price, making a small or strategic concession, accepting a compliant buyer offer, offering a permitted bundle or walking away. It compares gross profit, estimated acceptance, continuation cost and policy validity. Anchor replay demonstrates how an opening offer may affect the strategy while the merchant reservation floor remains independent of that anchor.

The Twin is also demand-planning aware: a requested scenario quantity may exceed live stock or the category's per-order limit without failing the simulation. It reports requested quantity, current stock, policy limit, immediately fulfillable quantity and the shortfall separately. Price paths and bundle options are calculated only for the quantity that can actually be fulfilled now. If stock is zero, it returns a clear walk-away result with no executable price paths. The Twin never reserves stock or converts a planning scenario into a sale; the live negotiation gate remains authoritative.

### Counterfactual and anti-anchoring intelligence

The seller calculates its price floor from store economics and policy before interpreting the buyer's offer:

- Margin floor = `unit_cost / (1 - minimum_gross_margin)`.
- Discount floor = `list_price * (1 - maximum_discount)`.
- Effective floor = the higher of those constraints.

The buyer's opening anchor cannot reduce this floor. Candidate actions are ranked only after policy-valid prices are calculated. The public seller's final-round allocation avoids deadlock while keeping each line at or above its policy floor.

### AI Deal Rescue

Diagnoses budget gaps, repeated rejection and inventory mismatch. It searches the merchant catalogue for alternatives and valid bundle configurations. Each recommendation is recalculated and checked against the product's category policy and available stock before it can become an offer.

### Security, trust and evidence

Buyer text is untrusted data. The seller treats fake competitor quotes, hidden instructions and unsupported stock claims as unverified input rather than policy authority. The deterministic gate verifies product identity, quantity, stock, list price, discount and minimum gross margin. Store data is authoritative for all price and inventory claims.

### Merchant catalogue and policy management

- Add, edit, activate and archive products.
- Configure per-category minimum gross margin, maximum discount and maximum order quantity.
- Import CSV data with additive-by-default semantics; explicit overwrite is required to replace existing SKUs.
- Keep each merchant's catalogue, policies, negotiations, benchmarks and audit history isolated by account.

## Benchmark evidence — public development evaluator only

The latest local run used five deterministic seeds, 210 negotiations per seed (1,050 total), the supplied official buyers, harness and evaluator, and the supplied ExampleSeller baseline. Results are summarised below. These are reproducible public-development results, not hidden-set results and not a promise of final competition performance.

| Seed | AgentX score | ExampleSeller score | Delta | Deal rate | Policy violations | Truth violations | Deadlocks |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 | 51.61 | 48.49 | +3.12 | 76.7% | 0 | 0 | 0 |
| 1 | 51.08 | 48.26 | +2.82 | 75.2% | 0 | 0 | 0 |
| 7 | 54.64 | 51.33 | +3.31 | 81.4% | 0 | 0 | 0 |
| 42 | 49.61 | 46.32 | +3.29 | 76.2% | 0 | 0 | 0 |
| 2026 | 48.37 | 43.31 | +5.06 | 72.9% | 0 | 0 | 0 |
| **Average** | **51.06** | **47.54** | **+3.52** | **76.5%** | **0** | **0** | **0** |

See `docs/OFFICIAL_BENCHMARK_RESULTS.md` for scope and reproduction details. Always run the supplied evaluator again against the exact current code before submitting. The hidden final evaluator uses different, agentic buyer behaviour and is not available here.

## Architecture

```text
Merchant workspace negotiation                 Official competition evaluation
                |                                             |
                v                                             v
       FastAPI + LangGraph                          Official harness.py
                |                                             |
                v                                             v
       Groq GPT-OSS 120B                         agentx_seller.py (deterministic)
       bounded intent/strategy                               |
                |                                             |
                +------------------+--------------------------+
                                   |
                                   v
                   Deterministic economic policy gate
                    margin / discount / stock / quantity
                                   |
                                   v
                       Valid offer / accept / walk away
                                   |
                                   v
                   Transcript, audit and benchmark records
```

The merchant workspace and official public benchmark are separate execution paths. The workspace uses LangGraph and can call Groq for bounded reasoning; the official evaluator calls the deterministic seller adapter directly through the unmodified organiser harness. The model never controls a price, modifies a policy or overrides deterministic verification.

Groq is also used by the optional LLM-buyer stress test. In every path, the model cannot set a price, modify store policy or override the deterministic validator. Keep the Groq key on the backend only.

## Local setup — Windows

Prerequisites: Python 3.12 recommended, Node.js 20 or 22 and npm.

1. Extract the repository and open PowerShell in the root.
2. (Optional, for local Groq calls) copy the single root template to the backend working directory and fill it locally:

```powershell
Copy-Item .env.example backend/.env
```

The repository intentionally contains only the blank root `.env.example`. The launchers do **not** create `.env` files or insert values. You can instead set environment variables in your shell. Production values belong in Render's Environment settings.

3. Start the product:

```powershell
.\run-uvicorn.ps1
```

The launcher creates `backend/.venv`, installs Python requirements, installs frontend dependencies, builds Vite with the same-origin `/api` base, applies Alembic migrations and starts Uvicorn.

Open `http://127.0.0.1:8000`. API health is `/health`; development API docs are at `/docs`.

### macOS / Linux

```bash
./run-uvicorn.sh
```

## Render deployment — Uvicorn, no Docker

Use a Render Python Web Service with the repository root as the Root Directory.

**Root Directory:** leave empty (repository root)  
**Build Command:**

```bash
bash scripts/render-build.sh
```

**Start Command:**

```bash
bash scripts/render-start.sh
```

**Health Check Path:** `/health`

The build script installs frontend and backend dependencies and builds React. The start script runs `alembic upgrade head` before launching Uvicorn. Attach Render PostgreSQL and set `DATABASE_URL` to its internal connection URL. `render.yaml` prompts for database and Groq secrets and generates a JWT secret. Do not put secrets in Vercel variables or commit them to Git.

For the current Vercel frontend + Render backend setup, keep the Vercel rewrite (`vercel.json`) so browser requests use same-origin `/api`. Remove `VITE_API_URL` from Vercel after deploying that proxy configuration. See `docs/VERCEL_PROXY_AUTH_SETUP.md`.

### Production environment settings

Set the actual values in Render → Environment. `.env.example` intentionally has blank values and is a variable-name template only.

| Variable | Purpose |
|---|---|
| `ENVIRONMENT` | Set `production` |
| `DATABASE_URL` | Render PostgreSQL internal URL |
| `AUTO_CREATE_SCHEMA` | `false`; use Alembic |
| `JWT_SECRET_KEY` | Random secret with at least 32 characters |
| `JWT_ISSUER` | Token issuer, e.g. `agentx-commerce` |
| `ACCESS_TOKEN_MINUTES` | Session lifetime in minutes |
| `COOKIE_SECURE` | `true` for HTTPS |
| `COOKIE_SAMESITE` | `lax` for same-origin Vercel proxy or single-origin Render |
| `CORS_ORIGINS` | Empty with same-origin proxy; otherwise exact HTTPS origins |
| `GROQ_API_KEY` | Private backend Groq API key |
| `GROQ_MODEL` | `openai/gpt-oss-120b` |
| `GROQ_REASONING_EFFORT` | `low`, `medium` or `high` |
| `GROQ_TIMEOUT_SECONDS` | Model request timeout |
| `GROQ_MAX_RETRIES` | Retry count |
| `GROQ_USER_REQUESTS_PER_HOUR` | Per-workspace usage allowance |
| `MAX_NEGOTIATION_ROUNDS` | Maximum negotiation turns, capped at 10 |

`GROQ_BASE_URL` has a backend default of `https://api.groq.com/openai/v1`; it is not a LangGraph URL and does not need to be separately configured. LangGraph is a Python dependency, not an external service.

## Competition workflows

1. Create a merchant account.
2. Open **Official Competition Arena** and import the official catalogue. Existing products and policies are not overwritten.
3. Run each supplied public buyer persona and inspect the full official harness transcript.
4. Run the official public benchmark at selected sample sizes and seeds; compare against ExampleSeller.
5. Run fairness replay and the optional Groq agentic-buyer stress test.
6. Download the agent card and validate the external JSON protocol.
7. Re-run the official evaluator on the exact commit that will be submitted.

The downloaded competition source is preserved unchanged apart from AgentX's own `agentx_seller.py` and `agentic_buyers.py` additions. Do not modify the organiser evaluator to improve results.

## API surface

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/logout` | Merchant account lifecycle and session revocation |
| GET | `/api/auth/me` | Current session |
| GET | `/api/dashboard` | Workspace metrics and audit activity |
| GET / POST / PATCH | `/api/products` | Merchant catalogue |
| GET / PUT | `/api/policies` | Category commercial policy |
| POST | `/api/store/import-csv` | Additive-by-default CSV import |
| GET | `/api/competition/manifest` | Competition data and feature status |
| POST | `/api/competition/import-catalogue` | Import the supplied 100-product catalogue |
| POST | `/api/competition/play` | Run a public buyer via official harness/evaluator |
| POST | `/api/competition/protocol/respond` | Stateful external buyer JSON protocol |
| POST | `/api/competition/benchmark` | Official evaluator vs ExampleSeller |
| POST | `/api/competition/agentic-stress` | Groq-powered buyer stress test |
| POST | `/api/competition/fairness` | Equivalent-buyer replay |
| GET | `/api/competition/runs` | Persistent competition run history |
| GET | `/api/agent-card` | Seller capability and policy card |
| POST | `/api/digital-twin/simulate` | Counterfactual commercial futures |
| GET | `/api/deal-rescue/{id}` | Deal deadlock diagnosis and rescue paths |
| POST | `/api/trust/inspect` | Inspect untrusted buyer language |
| POST | `/api/trust/validate-offer` | Deterministic offer validation |

## Operational boundaries

- The official public development harness is integrated. The organiser's hidden final buyer agents and dataset are not available locally.
- Locally generated Groq buyer agents are stress tests, not a reproduction of the hidden evaluation.
- Any predicted acceptance/willingness estimate is heuristic until calibrated against representative real traffic.
- The challenge product covers seller negotiation, policy enforcement and inventory-aware decisions. It is not a payment gateway, invoicing system, shipping/fulfilment platform or complete order-management system.
- Account email verification, password recovery, MFA and organisation roles are not included in this release.
- Before a real public merchant launch, complete a security review, PostgreSQL concurrency testing, rate-limit review and end-to-end browser testing on the deployment domains.
