# Guided workflow and automatic dataset update

This release changes the merchant workspace navigation and first-run experience.

## Primary workflow

1. **Negotiation workflow**: create and run a multi-round buyer negotiation.
2. **Negotiation Digital Twin**: carry the selected product, requested quantity, buyer persona, budget, latest offer, current round and rejection count forward. All values remain editable. Planning requests can exceed current stock; only currently fulfillable units are priced.
3. **Anti-Anchoring Experiment**: replay multiple buyer opening offers while keeping product cost, category policy and buyer context fixed. The seller reservation floor is calculated from store economics and policy, not the opening anchor.

The flow rail provides navigation between the stages. The step actions carry context so the merchant does not have to re-enter the scenario.

## Independent tools

AI Deal Rescue, Security & Trust and Benchmark Centre remain separate navigation items and can be opened at any time. They are not locked behind the primary workflow.

## Dataset navigation

The former Official Competition Arena page and navigation item have been removed. The public starter data is exposed from **Dataset & Sources**, placed at the bottom of the sidebar.

On authenticated workspace preparation, the frontend calls `POST /api/workspace/initialize`. This endpoint additively and idempotently provisions the 100 public products from `competition/official/store.csv` and the six category policy groups from `competition/official/policy.json`. Existing merchant SKUs and merchant-edited policies are not overwritten. The workspace is not mounted until provisioning and the system status request succeed; a retry state is shown if setup fails.

`GET /api/dataset` supplies the public data explorer, source file descriptions, policy data and merchant sync status. Merchants do not need to manually import the official starter kit. Optional merchant CSV upload remains available from Dataset & Sources and is additive by default.

## Deployment update

This release adds/updates API routes and UI only. It does **not** add a database model or Alembic migration.

1. Replace the GitHub repository source with this release and push to `main`.
2. Update the AWS Lightsail backend from the checked-out repository:

   ```bash
   cd ~/agentX
   git pull origin main
   sudo bash aws-lightsail/deploy-code.sh
   ```

   The deploy script syncs code, installs Python requirements, runs `alembic upgrade head` (no-op when already at the current head), and restarts the `agentx` systemd service.

3. Vercel should build automatically from the same GitHub push. The repository includes the same-origin `/api/:path*` rewrite to `https://16.178.202.219.sslip.io/api/:path*`. Keep `VITE_API_URL` unset in production. If a dashboard-level rewrite has also been configured, keep only one active `/api` rewrite to avoid duplicate routing rules.
4. Sign in and open **Dataset & Sources**. Confirm that 100 public starter products are synced. The auto-provisioning endpoint also runs during authenticated workspace preparation.
5. Run one test negotiation, one Digital Twin scenario, one anti-anchoring experiment, then test Deal Rescue, Security & Trust and Benchmark Centre independently.

Do not reset PostgreSQL and do not run `alembic stamp` for this release.

## Validation status

- Backend test suite: 36 tests passing.
- Python compile check: passed.
- Frontend JavaScript/JSX syntax parse: 15 files, zero syntax errors.
- Vercel JSON configuration parse: passed.
- A full Vite production build and browser E2E session were not run in the packaging environment because npm dependency installation timed out; Vercel's deployment build remains the final build verification.
