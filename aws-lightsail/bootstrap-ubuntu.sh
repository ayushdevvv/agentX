#!/usr/bin/env bash
set -Eeuo pipefail

# Run as root from the checked-out AgentX repository on Ubuntu 24.04.
if [[ "${EUID}" -ne 0 ]]; then
  echo "Run with: sudo bash aws-lightsail/bootstrap-ubuntu.sh [api-domain]" >&2
  exit 1
fi

SOURCE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ROOT="/opt/agentx/app"
VENV="/opt/agentx/venv"
ETC_DIR="/etc/agentx"
BACKUP_DIR="/var/backups/agentx"
API_DOMAIN="${1:-}"
VERCEL_ORIGIN="${2:-https://agentxnavkalp.vercel.app}"

if [[ ! "$VERCEL_ORIGIN" =~ ^https://[A-Za-z0-9.-]+$ ]]; then
  echo "Vercel origin must be an HTTPS origin, e.g. https://agentxnavkalp.vercel.app" >&2
  exit 1
fi

if [[ -f "/etc/agentx/agentx.env" ]]; then
  echo "AgentX is already bootstrapped at /etc/agentx/agentx.env." >&2
  echo "Refusing to rotate the DB password/JWT secret. Use deploy-code.sh for code updates." >&2
  exit 1
fi

if [[ ! -f "$SOURCE_ROOT/backend/alembic.ini" || ! -f "$SOURCE_ROOT/backend/requirements.txt" ]]; then
  echo "Could not find backend/alembic.ini and backend/requirements.txt." >&2
  echo "Run this script from the AgentX repository root." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
# 1 GB Lightsail profile: create modest swap headroom for package installation
# and brief memory spikes. Swap is a safety net, not a substitute for RAM.
if ! swapon --noheadings --show=NAME | grep -qx '/swapfile'; then
  if [[ ! -f /swapfile ]]; then
    fallocate -l 1G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=1024 status=progress
    chmod 0600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile
fi
if ! grep -qE '^/swapfile\s' /etc/fstab; then
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
cat > /etc/sysctl.d/99-agentx-memory.conf <<'SYSCTL'
vm.swappiness=15
vm.vfs_cache_pressure=50
SYSCTL
sysctl --system >/dev/null

apt-get install -y \
  python3 python3-venv python3-dev build-essential libpq-dev \
  postgresql postgresql-contrib postgresql-client \
  curl ca-certificates gnupg git rsync ufw openssl

# Install the official Caddy apt repository and package.
install -d -m 0755 /usr/share/keyrings
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  -o /etc/apt/sources.list.d/caddy-stable.list
chmod 0644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt-get update
apt-get install -y caddy

systemctl enable --now postgresql

# Dedicated unprivileged service account.
if ! id agentx >/dev/null 2>&1; then
  useradd --system --create-home --home-dir /opt/agentx --shell /usr/sbin/nologin agentx
fi
install -d -o agentx -g agentx -m 0755 "$APP_ROOT"
install -d -o root -g root -m 0700 "$ETC_DIR" "$BACKUP_DIR"

# Copy the checked-out project while keeping server secrets outside the repository.
rsync -a --delete \
  --exclude='.git/' --exclude='.venv/' --exclude='venv/' \
  --exclude='node_modules/' --exclude='frontend/dist/' \
  --exclude='*.db' --exclude='*.sqlite3' --exclude='.env' \
  "$SOURCE_ROOT/" "$APP_ROOT/"
chown -R agentx:agentx "$APP_ROOT"

# Tune PostgreSQL for a 1 GB Lightsail instance. PostgreSQL listens locally only.
PG_VERSION="$(ls /etc/postgresql | sort -V | tail -n 1)"
PG_CONF="/etc/postgresql/${PG_VERSION}/main/conf.d/agentx.conf"
install -d -m 0755 "/etc/postgresql/${PG_VERSION}/main/conf.d"
cat > "$PG_CONF" <<'PGCONF'
listen_addresses = '127.0.0.1'
shared_buffers = 128MB
effective_cache_size = 512MB
work_mem = 2MB
maintenance_work_mem = 32MB
max_connections = 20
wal_buffers = 8MB
max_wal_size = 512MB
min_wal_size = 80MB
checkpoint_completion_target = 0.9
PGCONF
chown root:root "$PG_CONF"
chmod 0644 "$PG_CONF"
systemctl restart postgresql

# Generate a URL-safe database password and create the local database/role.
DB_PASSWORD="$(openssl rand -hex 24)"
runuser -u postgres -- psql -v ON_ERROR_STOP=1 -v dbpass="$DB_PASSWORD" <<'SQL'
SELECT format('CREATE ROLE agentx LOGIN PASSWORD %L', :'dbpass')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'agentx')
\gexec
ALTER ROLE agentx WITH LOGIN PASSWORD :'dbpass';
SELECT 'CREATE DATABASE agentx OWNER agentx'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'agentx')
\gexec
ALTER DATABASE agentx OWNER TO agentx;
SQL

# Python virtual environment and application dependencies.
python3 -m venv "$VENV"
"$VENV/bin/python" -m pip --version
PIP_NO_CACHE_DIR=1 "$VENV/bin/python" -m pip install --no-cache-dir --prefer-binary -r "$APP_ROOT/backend/requirements.txt"
chown -R agentx:agentx /opt/agentx

# Determine a stable public DNS name. Attach a Lightsail static IP before running.
PUBLIC_IP="$(curl -4fsS --max-time 10 https://checkip.amazonaws.com | tr -d '[:space:]')"
if [[ ! "$PUBLIC_IP" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
  echo "Could not determine public IPv4. Check the instance networking." >&2
  exit 1
fi
if [[ -z "$API_DOMAIN" ]]; then
  API_DOMAIN="${PUBLIC_IP}.sslip.io"
fi

# Collect Groq key without echoing it. The key is stored only on this server.
if [[ -t 0 ]]; then
  printf 'Paste the Groq API key (input hidden): '
  read -r -s GROQ_API_KEY
  printf '\n'
else
  GROQ_API_KEY="${GROQ_API_KEY:-}"
fi
if [[ -z "${GROQ_API_KEY}" ]]; then
  echo "GROQ_API_KEY is required. Re-run with an interactive terminal." >&2
  exit 1
fi

JWT_SECRET_KEY="$(openssl rand -hex 32)"
cat > "$ETC_DIR/agentx.env" <<EOF
APP_NAME=AgentX_Commerce
ENVIRONMENT=production
DATABASE_URL=postgresql+psycopg://agentx:${DB_PASSWORD}@127.0.0.1:5432/agentx
AUTO_CREATE_SCHEMA=false
CORS_ORIGINS=${VERCEL_ORIGIN}
MAX_NEGOTIATION_ROUNDS=10
JWT_SECRET_KEY=${JWT_SECRET_KEY}
JWT_ISSUER=agentx-commerce
ACCESS_TOKEN_MINUTES=720
AUTH_COOKIE_NAME=agentx_session
COOKIE_SECURE=true
COOKIE_SAMESITE=lax
AUTH_LOGIN_ATTEMPTS=8
AUTH_WINDOW_MINUTES=15
GROQ_API_KEY=${GROQ_API_KEY}
GROQ_MODEL=openai/gpt-oss-120b
GROQ_REASONING_EFFORT=low
GROQ_TIMEOUT_SECONDS=18
GROQ_MAX_RETRIES=1
GROQ_USER_REQUESTS_PER_HOUR=120
EOF
chmod 0600 "$ETC_DIR/agentx.env"
chown root:root "$ETC_DIR/agentx.env"
printf '%s\n' "$API_DOMAIN" > "$ETC_DIR/api-domain"
chmod 0644 "$ETC_DIR/api-domain"

# Systemd keeps the API running continuously; no scale-to-zero/sleep behaviour.
cat > /etc/systemd/system/agentx.service <<'SERVICE'
[Unit]
Description=AgentX Commerce FastAPI backend
After=network-online.target postgresql.service
Wants=network-online.target
Requires=postgresql.service

[Service]
Type=simple
User=agentx
Group=agentx
WorkingDirectory=/opt/agentx/app/backend
EnvironmentFile=/etc/agentx/agentx.env
ExecStartPre=/opt/agentx/venv/bin/alembic upgrade head
ExecStart=/opt/agentx/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --proxy-headers --forwarded-allow-ips=127.0.0.1 --workers 1
Restart=always
RestartSec=4
TimeoutStartSec=120
TimeoutStopSec=30
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
ReadWritePaths=/opt/agentx /var/backups/agentx

[Install]
WantedBy=multi-user.target
SERVICE
systemctl daemon-reload
systemctl enable agentx

# Caddy obtains and renews a public HTTPS certificate for the sslip.io/custom hostname.
cat > /etc/caddy/Caddyfile <<EOF
${API_DOMAIN} {
  encode zstd gzip
  reverse_proxy 127.0.0.1:8000
}
EOF
chown root:root /etc/caddy/Caddyfile
chmod 0644 /etc/caddy/Caddyfile

# Host firewall. Do NOT expose PostgreSQL (5432) or Uvicorn (8000).
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
systemctl enable caddy
systemctl restart caddy

cat <<EOF

AgentX Lightsail bootstrap completed.

Application copy : ${APP_ROOT}
Python venv      : ${VENV}
PostgreSQL DB    : agentx (localhost only; 1 GB memory profile)
Swap             : 1 GB emergency headroom
Runtime env      : ${ETC_DIR}/agentx.env (root-only, contains secrets)
API hostname     : https://${API_DOMAIN}

NEXT:
  1. Import your Render PostgreSQL data using:
       sudo bash ${APP_ROOT}/aws-lightsail/migrate-render-to-aws.sh
  2. The migration script starts the AgentX service after a successful restore.
  3. Verify: curl -fsS https://${API_DOMAIN}/health
  4. Update Vercel proxy using:
       python ${APP_ROOT}/aws-lightsail/update-vercel-proxy.py https://${API_DOMAIN}

Before testing HTTPS, make sure the Lightsail networking firewall allows TCP 80 and 443.
The Lightsail instance firewall and UFW must both allow these ports for Caddy/ACME.
Vercel origin allowed for CSRF checks: ${VERCEL_ORIGIN}
EOF
