# AgentX on AWS Lightsail (no Docker)

This is the short-hackathon, low-cost deployment profile for AgentX:

- React frontend stays on Vercel.
- FastAPI + Uvicorn + LangGraph runs continuously on an Ubuntu Lightsail instance.
- PostgreSQL is installed on the same Lightsail instance to avoid a separately billed managed database.
- Groq remains the external inference API; `GROQ_API_KEY` is stored only in `/etc/agentx/agentx.env` on Lightsail.
- Caddy terminates HTTPS and proxies to Uvicorn on `127.0.0.1:8000`.
- Vercel rewrites `/api/*` to the HTTPS Lightsail hostname, preserving browser same-origin cookies.

## Recommended Lightsail size

This deployment is tuned for the existing **1 GB / 2 vCPU / 40 GB SSD** Lightsail plan ($7/month for the dual-stack bundle shown in your account). It creates 1 GB of swap as emergency headroom and tunes PostgreSQL conservatively (128 MB shared buffers, 20 maximum connections) with one Uvicorn worker. Swap is not a substitute for RAM: use sequential benchmark runs and monitor `free -h` / `vmstat 1` during the hackathon. If the service swaps heavily or is killed by the OOM manager, upgrade to 2 GB. Your AWS account is restricted to Sydney (`ap-southeast-2`), so this deployment uses that Region. The instance remains running until you stop or delete it; Lightsail bills hourly up to the monthly cap. A 72-hour run is approximately $0.68 compute before tax and optional snapshots.
Official pricing: https://aws.amazon.com/lightsail/pricing/

## 0. Before bootstrapping

1. Create an Ubuntu 24.04 LTS Lightsail instance in Sydney (`ap-southeast-2`) because this account is currently restricted to that Region.
2. Choose 1 GB RAM / 2 vCPU / 40 GB SSD with dual-stack (public IPv4 + IPv6).
3. Attach a static IP before configuring HTTPS.
4. In Lightsail Networking, allow TCP 22 (your IP only), 80 and 443. Do not expose 5432 or 8000.
5. Keep your latest AgentX source in the GitHub repository `ayushdevvv/agentX`. These scripts should be present in that checkout.
6. Connect using the Lightsail browser SSH terminal.

## 1. Get the repository on the instance

If the repository is public:

```bash
git clone https://github.com/ayushdevvv/agentX.git
cd agentX
```

If you already have a checkout on the server, `cd` to its repository root and pull the exact version you want to deploy.

## 2. Install the native Python stack

Run from the repository root. Pass a real domain as the optional first argument if you own one and its A record already points at the Lightsail static IP. Otherwise the script creates an HTTPS hostname using the public `sslip.io` wildcard-DNS service.

```bash
sudo bash aws-lightsail/bootstrap-ubuntu.sh 16.178.202.219.sslip.io https://agentxnavkalp.vercel.app
```

Or with your own API domain:

```bash
sudo bash aws-lightsail/bootstrap-ubuntu.sh api.your-domain.example https://your-frontend.vercel.app
```

The script installs Python, PostgreSQL, Caddy and OS packages; creates 1 GB emergency swap; applies a memory-conservative PostgreSQL configuration; makes a local PostgreSQL role/database; creates a random database password and JWT secret; asks for the Groq API key without echoing it; writes secrets to `/etc/agentx/agentx.env` (root-only); and creates a systemd service. By default it allows the known Vercel origin `https://agentxnavkalp.vercel.app` for the backend CSRF check. It does not start the API before the database is imported. Pass a custom API domain as the first argument and a different Vercel frontend origin as the second argument if needed.

Do not put secrets in the Git repository or `.env.example`.

## 3. Move the complete Render PostgreSQL database to Lightsail

In Render, find the database's **External Database URL** (not the Internal URL). Do not paste it into GitHub or chat.

On Lightsail, run:

```bash
sudo bash /opt/agentx/app/aws-lightsail/migrate-render-to-aws.sh
```

The script asks for the Render external URL with hidden input. It then:

1. Checks the Render schema against all AgentX ORM tables, columns, indexes and foreign keys.
2. If the complete 0006 schema is present but Alembic was previously stamped backward to 0005, it safely stamps the source revision to 0006. This changes only the Alembic version marker, not business tables.
3. Creates a custom-format `pg_dump` backup under `/var/backups/agentx/`.
4. Restores the dump into the new, empty Lightsail database.
5. Verifies Alembic revision 0006 and reports row counts for users, products, policies, negotiations and competition runs/sessions.
6. Starts the AgentX service only after a successful restore.

The target database must be empty. The script refuses to overwrite a non-empty target. Keep the Render database available as a rollback copy until you have verified the AWS app. Never delete the Render database during this deployment.

The backup and restore use PostgreSQL's `pg_dump` custom archive and `pg_restore`. Documentation: https://www.postgresql.org/docs/current/app-pgrestore.html

## 4. Verify the backend

```bash
sudo systemctl status agentx --no-pager
sudo journalctl -u agentx -n 100 --no-pager
cat /etc/agentx/api-domain
```

Then open `https://YOUR-API-DOMAIN/health`. Expected JSON includes `status: ok`, `database: ready`, and `llm_provider: groq`.

For this instance the API hostname is `16.178.202.219.sslip.io`; the static IPv4 is embedded in the hostname so the public DNS service resolves it to your Lightsail instance. `nip.io` and `sslip.io` both document this IP-in-hostname behavior. Caddy then obtains and renews a public TLS certificate if ports 80/443 are reachable and the certificate authority accepts the request. Ensure inbound TCP 80 and 443 are allowed in both the Lightsail firewall and UFW. Shared DNS/certificate services can be rate-limited; if certificate issuance fails, use a domain you control or retry with `16.178.202.219.nip.io`. Caddy HTTPS docs: https://caddyserver.com/docs/automatic-https

## 5. Point Vercel to AWS

From the source repository root on your computer, run (replace hostname with the value printed in `/etc/agentx/api-domain`):

```bash
python aws-lightsail/update-vercel-proxy.py https://YOUR-API-DOMAIN
```

Commit and push the changed `vercel.json` files. Vercel will continue serving the frontend while proxying `/api/*` to AWS. Remove `VITE_API_URL` from Vercel so the frontend uses relative `/api` requests.

Keep these settings on the Lightsail backend:

- `ENVIRONMENT=production`
- `COOKIE_SECURE=true`
- `COOKIE_SAMESITE=lax`
- `CORS_ORIGINS=https://agentxnavkalp.vercel.app` (the browser origin is preserved by Vercel rewrites and must be allowed by the backend CSRF check)
- `GROQ_MODEL=openai/gpt-oss-120b`

The Groq model is not installed on Lightsail. Groq hosts the inference API; the API key is securely stored on the Lightsail server and requests go from AWS to Groq over HTTPS.

## 6. Updating code

Pull the new source into your checkout, then run from the repo root:

```bash
sudo bash aws-lightsail/deploy-code.sh
```

This copies the new source to `/opt/agentx/app`, installs requirements, applies pending Alembic migrations and restarts the systemd service.

## 7. Operations and backups

```bash
# API logs
sudo journalctl -u agentx -f

# Caddy logs
sudo journalctl -u caddy -f

# Restart API
sudo systemctl restart agentx

# Health
curl -fsS https://$(cat /etc/agentx/api-domain)/health

# Manual database backup
sudo bash /opt/agentx/app/aws-lightsail/backup-local-db.sh
```

Before the hackathon demo, take a Lightsail instance snapshot and retain a separate database dump. For only 2–3 days this single-instance topology is intentionally cost-optimised, not highly available. If the instance is deleted or its disk fails, only external backups protect the database.

## Rollback

1. Change both Vercel rewrite targets back to the Render API URL and redeploy Vercel.
2. Leave the Lightsail server and its local database untouched while diagnosing.
3. Keep the Render PostgreSQL database until the AWS deployment is fully accepted.

## Important security notes

- PostgreSQL listens only on `127.0.0.1`; never open Lightsail TCP 5432.
- Uvicorn listens only on `127.0.0.1:8000`; only Caddy is public.
- SSH (22) should be restricted to your current IP.
- `/etc/agentx/agentx.env` is `0600` root-owned. Do not copy it into the repository.
- Groq API key is never sent to the browser.
- Use a static IPv4 so the `sslip.io` hostname and TLS certificate remain stable.
