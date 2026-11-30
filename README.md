# AgentX Commerce — Techfest Challenge 2

**A verified economic decision engine for autonomous buyer–seller commerce.**

AgentX is a merchant-side seller agent built for Techfest 2026–27 Challenge 2, **Selling to Machines**. It negotiates price and product bundles with buyer agents through the organiser's JSON message protocol. Its core promise is to pursue profitable deals without violating merchant policy, overselling inventory, accepting below-floor prices or making unsupported claims.

The product uses React JSX, FastAPI, LangGraph, Groq `openai/gpt-oss-120b`, SQLAlchemy, Alembic and Uvicorn. In the merchant workspace, LangGraph can use Groq to interpret buyer intent and recommend bounded strategy options; deterministic seller code retains authority over every price, policy approval, stock check and final execution. The official public-evaluator adapter is deliberately deterministic so its behaviour is reproducible and compatible with the supplied synchronous harness. Groq-powered buyer agents are available as a separate adversarial stress test.

**Current deployment target:** Vercel frontend + always-on AWS Lightsail FastAPI/PostgreSQL backend. See [`aws-lightsail/README.md`](aws-lightsail/README.md) for the no-Docker setup and Render database migration.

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

### Guided negotiation workflow

After a merchant signs in, AgentX automatically provisions the supplied 100-product public starter catalogue and six category policy groups into that merchant's workspace. Provisioning is additive and idempotent: existing merchant SKUs and edited category policies are preserved. The user does not need to manually import the organiser's starter files to begin.

The primary workflow is deliberately guided:

1. **Negotiation workflow** — select an in-stock product, buyer persona, quantity and budget; run a multi-round JSON buyer/seller conversation.
2. **Negotiation Digital Twin** — carry the same product, quantity, budget, buyer persona, current offer, round and rejection context forward automatically. Compare policy-filtered counterfactual futures, inventory shortfalls and bundle options. The scenario controls remain editable.
3. **Anti-Anchoring Lab** — replay four different buyer opening anchors while holding product economics and category policy constant. Compare seller reservation floors, recommended responses and floor invariance in animated cards. Scenario values are carried forward but remain editable for controlled experiments.

The flow rail lets users move between the three stages; the next-step actions carry context rather than asking users to re-enter the scenario. AI Deal Rescue, Security & Trust and Benchmark Centre remain independent tools and can be opened at any time. Dataset & Sources sits at the bottom of the workspace navigation and exposes the included public data files, workspace sync status, product/policy explorer and optional merchant CSV upload.

### Official Benchmark Centre

Run the supplied evaluator against the same generated public scenarios for AgentX and the supplied ExampleSeller baseline, using the merchant workspace catalogue and category policies. The public starter catalogue is automatically provisioned for each merchant. Leave its policy values unchanged when reproducing the published public-starter results. Supported public batch sizes are 30, 60, 120 or 210 negotiations, with deterministic seed selection and worker configuration. Results include total score, score delta, closure, profit/margin, policy violations, truth violations, deadlocks and buyer-persona breakdowns. Runs are saved to the merchant workspace and can be exported.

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

## Latest guided workflow update

The primary flow now links **Negotiation workflow → Negotiation Digital Twin → Anti-Anchoring Experiment**, with the same scenario context carried between stages. AI Deal Rescue, Security & Trust and Benchmark Centre remain independent tools. The former Official Competition Arena page has been removed; the supplied public dataset is provisioned automatically after sign-in and can be inspected at the bottom of the sidebar under **Dataset & Sources**. See [`docs/GUIDED_FLOW_DATASET_UPDATE.md`](docs/GUIDED_FLOW_DATASET_UPDATE.md) for update/deployment instructions.

## Local setup — Windows

Prerequisites: Python 3.12 recommended, Node.js 20 or 22 and npm.

1. Extract the repository and open PowerShell in the root.
2. (Optional, for local Groq calls) copy the single root template to the backend working directory and fill it locally:

```powershell
Copy-Item .env.example backend/.env
```

The repository intentionally contains only the blank root `.env.example`. The launchers do **not** create `.env` files or insert values. You can instead set environment variables in your shell. Production values belong in the protected AWS server environment file (`/etc/agentx/agentx.env`), never in Git or Vercel.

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

## AWS Lightsail deployment — Vercel frontend + AWS backend/database, no Docker

For the temporary AgentX hackathon deployment, keep React on Vercel and move FastAPI, PostgreSQL and protected Groq configuration to one always-on Ubuntu Lightsail instance. The native-Python deployment, HTTPS, database backup/restore and Vercel proxy instructions are in [`aws-lightsail/README.md`](aws-lightsail/README.md).

Current temporary hackathon instance: Linux/Unix, 1 GB RAM / 2 vCPU / 40 GB SSD, Sydney (`ap-southeast-2`), dual-stack public IPv4/IPv6. The $7/month bundle is configured with 1 GB of emergency swap, conservative PostgreSQL memory settings and one Uvicorn worker. Swap is not a substitute for RAM; keep public benchmark runs sequential and upgrade if monitoring shows sustained memory pressure. Lightsail instances do not scale to zero while running. Billing is hourly up to the monthly cap.

The migration script first validates the existing Render database schema against every AgentX ORM table, column, index and foreign key, then creates a `pg_dump` backup, restores it into local PostgreSQL on Lightsail and verifies all merchant/competition row counts. It keeps the old Render database available for rollback; do not delete it until the AWS deployment is verified.

The Groq model itself remains hosted by Groq. `GROQ_API_KEY` is kept only in `/etc/agentx/agentx.env` on Lightsail and never shipped to Vercel. PostgreSQL and the application runtime are on AWS.

For Vercel authentication, use the Vercel `/api/*` rewrite to the HTTPS Lightsail hostname. The browser keeps same-origin requests and cookies; the backend `CORS_ORIGINS` must still include the Vercel frontend origin because the proxy preserves the browser `Origin` header for CSRF validation.

The old Render Web Service configuration is retained only as a rollback/reference path. It is no longer the intended primary backend after the Lightsail migration.

## Competition workflows

1. Create a merchant account.
2. Confirm the public catalogue and policy sync in **Dataset & Sources** (it is provisioned automatically on sign-in).
3. Run buyer scenarios through **Negotiation workflow** and carry them into the Digital Twin and Anti-Anchoring Lab.
4. Run the public evaluator in **Benchmark Centre** at selected sample sizes and seeds; compare against ExampleSeller.
5. Run fairness replay and the optional Groq agentic-buyer stress test.
6. Download the agent card from Dataset & Sources and validate the external JSON protocol through the backend API.
7. Re-run the official evaluator on the exact commit that will be submitted.

The downloaded competition source is preserved unchanged apart from AgentX's own `agentx_seller.py` and `agentic_buyers.py` additions. Do not modify the organiser evaluator to improve results.

## API surface

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register`, `/login`, `/logout` | Merchant account lifecycle and session revocation |
| GET | `/api/auth/me` | Current session |
| GET | `/api/dashboard` | Workspace metrics and audit activity |
| POST | `/api/workspace/initialize` | Automatically provision public starter products and category policies on first workspace access |
| GET | `/api/dataset` | Inspect public dataset files and merchant workspace sync status |
| GET / POST / PATCH | `/api/products` | Merchant catalogue |
| GET / PUT | `/api/policies` | Category commercial policy |
| POST | `/api/store/import-csv` | Additive-by-default CSV import |
| GET | `/api/competition/manifest` | Competition data and feature status |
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
