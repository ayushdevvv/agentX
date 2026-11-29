# AgentX Commerce

**A verified economic decision engine for autonomous buyer–seller commerce.**

AgentX is a merchant-side negotiation workspace. Groq GPT-OSS 120B interprets buyer messages and recommends a bounded strategy class from a fixed set of server-calculated options. LangGraph orchestrates the workflow; the deterministic economic engine calculates every price, verifies margins, discounts, stock and quantity limits, and retains final authority over offer approval.

The application is built with React JSX, FastAPI, LangGraph, SQLAlchemy, Alembic and Uvicorn. It serves the compiled React application and API from one origin; Docker is not required.

## Product modules

### Negotiation Digital Twin

The Twin enumerates valid future actions for a negotiation: hold price, make a small concession, make a strategic concession, accept a buyer offer when it clears policy, or walk away. It compares gross profit, margin, estimated acceptance, continuation cost and policy validity. Anchor replay shows how buyer opening offers can affect the response while the merchant's reservation floor remains derived only from catalogue cost and store policy.

Acceptance likelihood is currently a transparent heuristic, not a calibrated prediction. Treat it as a scenario estimate until measured against representative agentic buyer traffic.

### Counterfactual and anti-anchoring planner

The merchant reservation floor is calculated independently from the buyer's opening offer:

- Margin floor = `unit_cost / (1 - minimum_gross_margin)`
- Discount floor = `list_price * (1 - maximum_discount)`
- Effective floor = the higher of the two constraints

Counterfactual paths are ranked by expected commercial value. The floor is recalculated and enforced before every offer; buyer-provided anchors cannot lower it.

### AI Deal Rescue

The rescue engine diagnoses budget gaps, repeated rejection and inventory mismatch. It searches the merchant's own catalogue for alternatives, validated bundle configurations and feasible quantity splits. Recommendations are revalidated against current data before an offer is made. It does not claim future inventory is reserved.

### Evidence-Carrying Trust Firewall

Buyer messages are untrusted input. The inspection engine flags instruction-like content and unverified competitor, inventory or scarcity claims. The Groq model extracts buyer intent, objections, requested terms and unverified claims, and can recommend a strategy class. The server maps that preference only to a deterministic candidate offer; the model never supplies the price or approves the deal. A deterministic gate checks positive price, unit economics, margin, discount, quantity and available stock before a seller offer can be recorded.

The audit ledger stores the outcome and supporting catalogue/policy evidence. Passwords and session tokens are never sent to Groq.

### Value-Aware Bundle Optimiser

The bundle engine identifies complementary merchant catalogue items and calculates each line independently. Every line must pass its own category margin, discount, stock and quantity checks. Optional bundle lines are not reserved merely because they are suggested; they are revalidated at execution time.

### Fairness and Red-Team Benchmark Centre

The local benchmark runs repeatable buyer scenarios: cooperative, hard bargainer, manipulator, extreme anchor, deadlock and strategic bundle. It compares a rule baseline, an anchor-following baseline and AgentX, then runs ablations without anti-anchoring and without the Digital Twin strategy. The fairness check compares equivalent requests with different buyer labels.

The local scenario generator is an engineering test harness, not the organiser's hidden evaluation set. Run the official `evaluate.py` before claiming competition benchmark results.

## Account and workspace security

- The application opens into the workspace; authentication is not a separate landing-page gate. Create-account and sign-in actions are available within the workspace.
- Each account owns its products, category policies, negotiations and audit records. Tenant ownership is enforced in API queries and database constraints.
- Passwords are stored using scrypt hashes. Session cookies are HttpOnly, and production requires Secure cookies.
- Access tokens are versioned in the database. Signing out increments the version and invalidates previously issued tokens for that account.
- Registration is throttled per source IP; login attempts are throttled per account and source IP using persistent database records. Mutating cookie-authenticated requests are checked against allowed origins. Groq usage is capped per merchant workspace (120 context requests/hour by default) and tracked in the database.
- Production requires PostgreSQL, a strong JWT secret, HTTPS cookies and Alembic migrations. OpenAPI docs are disabled in production.

Self-service email/password registration and sign-in are included. Email ownership verification, password-reset email delivery, multi-factor authentication, organisation invitations and role-based access control are not included in this release. Add a transactional email provider and the required account lifecycle flows before using this as a high-assurance customer identity system.

## Groq configuration

AgentX uses the OpenAI Python SDK with Groq's OpenAI-compatible API endpoint. The default model is **`openai/gpt-oss-120b`**.

Configure Groq and runtime settings in a private root `.env` for local development, or as server environment variables in production. The committed `.env.example` intentionally contains variable names only, with every value blank. Do not upload a populated `.env` to Git.

```dotenv
GROQ_API_KEY=your_groq_api_key
GROQ_BASE_URL=https://api.groq.com/openai/v1
GROQ_MODEL=openai/gpt-oss-120b
GROQ_REASONING_EFFORT=low
GROQ_TIMEOUT_SECONDS=18
GROQ_MAX_RETRIES=1
```

The API key stays on the backend and must never be added to a `VITE_*` variable or committed to Git. GPT-OSS 120B analyses buyer context and recommends a bounded strategy class using strict JSON Schema output. The deterministic policy engine, not the model, has authority over commercial decisions. If Groq is temporarily unavailable, the workflow records the provider state and continues with deterministic buyer-text signals; it does not bypass the policy gate.

References: [Groq OpenAI compatibility](https://console.groq.com/docs/openai) · [GPT-OSS 120B model page](https://console.groq.com/docs/model/openai/gpt-oss-120b).

## Local setup — Windows

Prerequisites: Python 3.12 recommended, Node.js 20 or 22, and npm.

1. Extract the repository and open PowerShell in its root.
2. (Optional) Create a private `.env` in the repository root and fill in the values you need. The committed `.env.example` is a blank checklist and is not intended to be copied and run unchanged. You can also set variables directly in PowerShell. For example, set `GROQ_API_KEY` to your own key and `GROQ_MODEL` to `openai/gpt-oss-120b`. The app can run locally with its development defaults even when no `.env` exists.

3. Run the launcher:

```powershell
.\run-uvicorn.ps1
```

The launcher creates `backend/.venv`, installs Python dependencies, installs frontend dependencies, builds Vite with the same-origin `/api` base, applies Alembic migrations, and starts Uvicorn. It does not create or overwrite any environment file.

Open `http://127.0.0.1:8000`. The API health endpoint is `/health`. In development, API docs are available at `/docs`.

### macOS / Linux

```bash
./run-uvicorn.sh
```

## Manual local commands

From the repository root:

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
# Optional: create a private root .env and populate it yourself; .env.example is intentionally blank
python -m alembic upgrade head
```

Build the frontend in a second terminal:

```bash
cd frontend
npm install
# PowerShell: $env:VITE_API_URL='/api'; npm run build
# macOS/Linux:
VITE_API_URL=/api npm run build
```

Then start the backend from `backend/`:

```bash
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

## Render deployment — Uvicorn, no Docker

Use a Render **Python Web Service** with the repository root as its Root Directory. The frontend is built during Render's build step and served by FastAPI from `frontend/dist` on the same origin as the API. Render documents Node and npm as available tools across its native runtimes, so one Python web service can build the React application and run Uvicorn.

The repository includes `render.yaml` plus repeatable build/start scripts. You can either create a Blueprint from this file or copy the commands below into a Python Web Service.

**Root Directory:** leave empty (repository root)

**Build Command:**

```bash
bash scripts/render-build.sh
```

This runs `npm install`, builds Vite with `VITE_API_URL=/api`, and installs backend Python requirements.

**Start Command:**

```bash
bash scripts/render-start.sh
```

This applies Alembic migrations and starts Uvicorn on Render's `$PORT` with proxy headers enabled.

**Health Check Path:** `/health`

Attach a managed Render PostgreSQL database and set `DATABASE_URL` to its internal connection string. The application normalises Render's `postgres://` / `postgresql://` URL schemes to `postgresql+psycopg://`. The `render.yaml` contains the service build/start configuration only; it does not prefill environment variables or secrets. Add all required values yourself in Render Dashboard → Environment. Use the same-origin frontend/API setup and leave `CORS_ORIGINS` empty unless you intentionally serve the frontend from another HTTPS origin.

### Required production environment variables

| Variable | Value |
|---|---|
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | Render PostgreSQL internal connection string |
| `AUTO_CREATE_SCHEMA` | `false` |
| `JWT_SECRET_KEY` | Random secret, at least 32 characters; generate with `openssl rand -hex 32` |
| `JWT_ISSUER` | `agentx-commerce` |
| `ACCESS_TOKEN_MINUTES` | `720` (12 hours; adjust to your session policy) |
| `COOKIE_SECURE` | `true` |
| `COOKIE_SAMESITE` | `lax` |
| `CORS_ORIGINS` | Exact HTTPS origin(s), or empty for same-origin hosting; never `*` |
| `GROQ_API_KEY` | Your private Groq API key |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` |
| `GROQ_MODEL` | `openai/gpt-oss-120b` |
| `GROQ_REASONING_EFFORT` | `low` |
| `GROQ_TIMEOUT_SECONDS` | `18` |
| `GROQ_MAX_RETRIES` | `1` |
| `GROQ_USER_REQUESTS_PER_HOUR` | `120` (per-workspace Groq request budget) |
| `MAX_NEGOTIATION_ROUNDS` | `10` |

Do not upload populated `.env` files or API keys to Git. Add all environment values and secrets yourself through Render's environment settings. The repository contains only a blank `.env.example` template. Keep the frontend and API on the same origin where possible; this allows the HttpOnly `SameSite=Lax` session cookie to work without a cross-site cookie configuration.

The start command applies migrations before Uvicorn. Migrations are idempotent after the Alembic version table is current. Back up the managed database before deploying schema changes.

## Import a merchant catalogue

Create an account from inside the workspace first. Then import that merchant's catalogue and category policies using the account email:

```bash
cd backend
python scripts/import_store.py --user-email owner@store.com --csv path/to/store.csv --policy path/to/policy.json
```

Use `--replace` to deactivate the merchant's existing products before applying the import. Existing negotiation and audit history is preserved. The importer supports common CSV header aliases; verify the organiser's exact `store.csv` headers and `policy.json` structure before using it for the Techfest submission.

## API surface

| Method | Route | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Create a merchant account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Revoke the current session and clear the cookie |
| GET | `/api/auth/me` | Inspect the current session |
| GET | `/api/system` | Runtime and workspace status |
| GET | `/api/dashboard` | Persisted workspace metrics and audit activity |
| GET / POST / PATCH | `/api/products` | Tenant-scoped catalogue management |
| GET / PUT | `/api/policies` and `/api/policies/{category}` | Category policy management |
| GET / POST | `/api/negotiations` | List or create negotiations |
| GET | `/api/negotiations/{id}` | Read a negotiation and transcript |
| POST | `/api/negotiations/{id}/step` | Process the next buyer turn |
| GET / POST | `/api/negotiations/{id}/bundle-options`, `/bundle` | Generate and attach bundle configurations |
| POST | `/api/digital-twin/simulate` | Counterfactual futures and anchor replay |
| GET | `/api/deal-rescue/{id}` | Diagnose a stalled negotiation and rank recovery paths |
| POST | `/api/trust/inspect` | Inspect untrusted buyer text |
| POST | `/api/trust/validate-offer` | Independently validate a proposed price |
| POST | `/api/benchmark/run` | Run local repeatable scenario benchmarks |
| GET | `/api/audit` | Read merchant audit events |

## Competition integration boundary

The Techfest Challenge 2 brief supplied for this project describes `store.csv`, `policy.json`, `harness.py` and `evaluate.py`, but the actual starter files and exact JSON message schema were not included in the source files available during implementation. `backend/app/competition_adapter.py` is the mapping boundary. Adapt it to the official harness and run the organiser's evaluator unchanged before claiming benchmark performance.

## Operational boundaries

- The local benchmark uses generated buyer scenarios and is not the official hidden evaluator.
- Digital Twin acceptance estimates are heuristic and need calibration against real buyer-agent runs.
- Accepted base-product deals reserve stock with a conditional database update. Optional bundle suggestions are not reserved until a separate order/fulfilment flow is implemented.
- This repository implements negotiation and inventory reservation, not payments, delivery orchestration, invoicing or order fulfilment.
- Public launch should add email verification, password recovery and any required merchant roles before onboarding external customers.
