# Build and Validation Status

Last checked: 29 November 2026.

## Validated in this source build

- Python bytecode compilation for application, migrations, importer and tests.
- 24 backend tests pass, including policy boundaries, anchor invariance, benchmark ablations, password/session handling, cookie and bearer logout revocation, registration throttling, sign-in, cross-origin and cross-scheme mutation rejection, merchant workspace isolation and per-workspace Groq request limits.
- API integration flow passes for account creation, product creation, accepted negotiation, conditional inventory reservation, second-workspace isolation and logout revocation.
- Alembic migration chain upgrades a clean SQLite database through revision `0005_groq_request_budget`.
- `alembic check` reports no model/migration drift.
- FastAPI health endpoint returns HTTP 200 in the API integration test.
- Render build/start scripts and same-origin deployment settings are included.
- JSX source files were syntax-checked in the prior source build. A full Vite production bundle has not been completed in this environment because npm dependency installation timed out.

## Requires deployment credentials or a live environment

- A real Groq API request using the merchant's `GROQ_API_KEY` and `openai/gpt-oss-120b`. No API key is included in source or tests.
- PostgreSQL integration and concurrent stock-reservation verification against the actual Render database.
- Full Vite production build and browser rendering. npm package installation timed out in this build environment, so the Render/local build script performs this during deployment/start preparation.
- Live HTTPS, cookie and proxy-header behaviour on the final Render hostname.
- Email ownership verification, password reset, MFA and organisation/role management are not part of this release.
- The actual Techfest `store.csv`, `policy.json`, `harness.py` and `evaluate.py` were not included in the supplied source brief. The importer and competition adapter must be verified against those official files.

## Evaluation boundaries

- Acceptance likelihood is a heuristic scenario estimate, not a calibrated probability.
- Local buyer scenarios are repeatable engineering tests, not the organiser's hidden evaluation set.
- Base-product inventory is conditionally reserved when the seller accepts. Optional bundle suggestions require their own order execution flow before inventory is reserved.
- The current release is not a payment gateway, invoicing system or fulfilment platform.
