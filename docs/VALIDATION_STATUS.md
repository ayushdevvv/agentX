# Build and Validation Status

Last checked: 27 November 2026.

## Passed in the build environment

- Python bytecode compilation for the backend, migrations, scripts and tests.
- Backend unit suite: **9 passed**.
- Alembic initial migration against SQLite.
- Alembic metadata drift check: no pending schema operations.
- FastAPI TestClient smoke flow: health/readiness, catalogue and policies, negotiation creation and next round, optional bundle configuration, Digital Twin future and anchor replay, deal rescue, trust inspection, deterministic offer validation, and synthetic benchmark.
- Store importer smoke test with a sample `store.csv` and `policy.json` fixture.
- JSX/JavaScript syntax transpilation check for all **10** frontend source files.
- Uvicorn launcher syntax review and same-origin SPA serving path.

## Not verified in this offline build environment

- The installed environment did not have LangGraph, so API smoke tests exercised the deterministic same-node fallback. The repository contains the actual LangGraph `StateGraph` implementation and pins LangGraph in `backend/requirements.txt`, but that installed graph runtime was not exercised here.
- npm dependency installation was unavailable in the build environment, so a full Vite production bundle was not generated. Frontend source syntax was checked, but browser rendering and end-to-end UI tests still need to be run after `npm install`.
- A full Uvicorn + compiled-frontend runtime still needs to be exercised after installing npm dependencies and building `frontend/dist`.
- The official Techfest `store.csv`, `policy.json`, `harness.py` and `evaluate.py` were not included in the source brief available for this build. The local benchmark is synthetic and is not evidence of hidden-set performance.

## Important product boundaries

- Acceptance scores are heuristic estimates, not calibrated probabilities.
- The stock check is authoritative at decision time, but this build does not atomically reserve or decrement inventory.
- The optional bearer token is a single-service gate, not multi-user identity or role-based access control.

The repository README and competition-readiness note describe the steps required before a public multi-tenant production deployment or official competition submission.
