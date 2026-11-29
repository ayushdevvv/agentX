# AgentX Commerce — Technical Architecture

## Goal

AgentX is a store-side autonomous seller agent. It interprets untrusted buyer language, evaluates alternative commercial futures, and decides whether to accept, counteroffer, offer a validated bundle, rescue a stalled negotiation or walk away. The language model is not the authority for price or policy. Store catalogue data and deterministic application rules are authoritative.

## Runtime sequence

1. **Validate the buyer turn** — FastAPI checks the authenticated merchant, negotiation state, input schema and product ownership.
2. **Parse buyer context and strategy preference** — LangGraph calls Groq GPT-OSS 120B to extract structured intent, objections, requested terms and unverified buyer claims. The model may recommend a bounded action class; it receives no internal unit cost or margin and cannot return a price. Buyer content is encoded as data and treated as untrusted.
3. **Establish merchant valuation** — the deterministic economic engine calculates the reservation floor from cost, list price and category policy.
4. **Simulate futures** — counterfactual paths are evaluated for profit, acceptance heuristic, continuation cost and policy validity. The Digital Twin exposes the candidate paths and anchor replay.
5. **Choose the action** — the deterministic engine calculates candidate actions. Groq's preference can select only a matching candidate from that set; unavailable or policy-invalid candidates are ignored. The fallback engine remains active if Groq is unavailable.
6. **Verify the offer** — a final deterministic gate rechecks margin, discount, quantity and inventory. If a deal is accepted, a conditional database update atomically reserves the base product quantity.
7. **Compose and persist** — the response, transcript, workflow trace and evidence are written to the merchant's workspace and audit log.

## Trust boundary

```text
Untrusted buyer message
        |
        v
Groq GPT-OSS 120B: structured context + bounded strategy advice
        |
        v
Deterministic economic decision engine
        |
        v
Final policy + stock reservation gate <--- merchant catalogue and policy
        |
        +---- blocked ----> explain / walk away
        |
        +---- approved ---> transcript + audit evidence
```

The model cannot set cost, modify inventory, change policy or invent a price. Its structured output is restricted to an enumerated strategy preference and buyer-context fields. A preference can only select an existing candidate already calculated by the server; the final price, policy validation and approval remain deterministic.

## Components

| Component | Responsibility |
|---|---|
| React JSX + Vite | Workspace interface and real API-backed views |
| FastAPI | Typed API, auth middleware, validation, routing and static SPA serving |
| LangGraph | Parse → evaluate → verify → compose orchestration |
| Groq GPT-OSS 120B | Buyer intent, claim extraction and bounded action-class preference through Groq's OpenAI-compatible endpoint |
| Deterministic engine | Reservation floors, candidate actions, policy checks and economic selection |
| Digital Twin | Counterfactual paths and buyer-anchor sensitivity replay |
| Deal Rescue | Catalogue alternatives, bundle configuration and stalled-deal diagnosis |
| SQLAlchemy + Alembic | Persistent merchant data and schema evolution |
| PostgreSQL | Production persistence; SQLite for local development |
| Uvicorn | ASGI runtime; serves API and compiled Vite application from one origin |

## Authentication and tenant isolation

- Merchant accounts use scrypt password hashes and signed access tokens stored in HttpOnly cookies.
- Session versions are stored in PostgreSQL; logout increments the version to revoke existing access tokens.
- Registration is throttled by source IP; login throttling is applied by account and source IP. Auth throttling state is stored in the database to work across multiple API processes.
- Groq calls are recorded per merchant and capped at a configurable hourly allowance (120 by default); usage records are pruned after 48 hours.
- Cookie-authenticated state changes require a trusted request origin.
- Products, category policies, negotiations and audit records have a non-null `user_id` foreign key. Queries filter by authenticated merchant ID.
- Production runs only with PostgreSQL, secure cookies and migrations applied.

Email ownership verification, password-reset delivery, MFA and role-based access are not implemented in this release.

## Stock handling

Stock is checked during negotiation. When a seller accepts a deal, the application runs one conditional SQL update requiring `stock >= requested_quantity` and decrements stock in the same transaction as the deal state and audit record. Concurrent accepts cannot reserve the same remaining units. Optional bundle lines are quoted independently but are not reserved by this base-product acceptance flow.

## Model configuration

`backend/app/llm_adapter.py` uses the OpenAI Python SDK with Groq's base URL `https://api.groq.com/openai/v1` and model `openai/gpt-oss-120b`. Configure `GROQ_API_KEY` only in the backend environment. The model receives buyer text as JSON data, together with a limited strategy context that excludes internal costs and margins. It returns a strict JSON Schema-constrained analysis and bounded action preference. The server maps that preference to an existing candidate and revalidates it; failures fall back to deterministic buyer-text analysis.

## Runtime and deployment

The no-Docker Uvicorn launcher installs dependencies, builds the React bundle, applies Alembic migrations and starts FastAPI. FastAPI serves `frontend/dist` from the same origin as `/api`. Render uses a Python Web Service; its native build environment provides Node/npm for the Vite build. `scripts/render-build.sh` builds the frontend and installs Python dependencies; `scripts/render-start.sh` applies migrations and launches Uvicorn. `render.yaml` supplies the service configuration and prompts for the PostgreSQL URL and Groq API key while generating a JWT secret.

## Operational boundaries

- Digital Twin acceptance estimates remain heuristic until calibrated.
- The local benchmark is a reproducible scenario harness, not the official hidden evaluator.
- Payment, invoicing, fulfilment, email verification, password recovery, MFA and merchant role management are outside the current release.
- The official Techfest starter kit's exact JSON message schema must be mapped and tested before submission.
