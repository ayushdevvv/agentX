# Build and Validation Status

Last checked: 29 November 2026.

## Backend and official competition path validated

- Backend test suite: **28 tests passed**.
- Python compilation passed for FastAPI application, official runtime adapter, official seller, agentic buyer adapter and migration modules.
- Alembic migration chain runs through `0006_competition_runtime` on a clean test database, including competition run/session tables.
- Alembic model/schema drift check passed in the local validation environment.
- Account registration/login, merchant isolation, session revocation, throttling, CSV import and stock reservation are covered by API tests.
- Official catalogue import, official buyer play, external JSON protocol, fairness replay and official evaluator endpoint are covered by API tests.
- The official public evaluator ran five seeds × 210 negotiations = 1,050 cases. Mean score: AgentX 51.06; supplied ExampleSeller 47.54. Across those runs: zero policy violations, zero truth violations and zero deadlocks. Full table: `OFFICIAL_BENCHMARK_RESULTS.md`.

## Frontend and deployment validation

- React JSX pages and API flows were written and manually reviewed.
- A complete Vite production build and browser end-to-end test could not be completed in this offline build environment because npm package installation timed out. The included Render/local build commands execute `npm install` and `vite build` in the deployment environment.
- Live Groq calls, Render PostgreSQL concurrency and the final Vercel/Render cookie proxy need verification with the user's deployment credentials and domains.
- The public hidden final evaluation dataset and agentic buyer bots are not included, so no hidden-set result is claimed.

## Known product boundaries

- Groq-powered buyer bots provide supplementary stress testing only; they do not reproduce hidden organiser buyer agents.
- Digital Twin acceptance estimates are heuristics pending calibration on representative real buyer sessions.
- Payment processing, invoicing, shipment/fulfilment and order management beyond seller negotiation/stock reservation are not part of this release.
- Email ownership verification, password recovery, MFA and organisation roles are not implemented.


## Digital Twin inventory-aware planning patch

- Scenario requests above live stock or the category order limit no longer fail with an HTTP 422.
- The response reports requested, available, fulfillable and unfulfillable quantities.
- Counterfactual offer paths are computed only for immediately fulfillable units and still pass the existing deterministic inventory, margin, discount and order-limit checks.
- Zero-stock scenarios return a walk-away recommendation and no executable prices.
- The frontend defaults to an in-stock product/quantity where possible, displays current stock, and makes partial-fulfilment scope explicit.
- This is simulation-only: no inventory is reserved or sold by the Digital Twin endpoint.
