#!/usr/bin/env bash
set -Eeuo pipefail
if [[ "${EUID}" -ne 0 ]]; then
  echo "Run with: sudo bash aws-lightsail/deploy-code.sh" >&2
  exit 1
fi
SOURCE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ROOT="/opt/agentx/app"
VENV="/opt/agentx/venv"
rsync -a --delete \
  --exclude='.git/' --exclude='.venv/' --exclude='venv/' \
  --exclude='node_modules/' --exclude='frontend/dist/' \
  --exclude='*.db' --exclude='*.sqlite3' --exclude='.env' \
  "$SOURCE_ROOT/" "$APP_ROOT/"
chown -R agentx:agentx "$APP_ROOT"
"$VENV/bin/pip" install -r "$APP_ROOT/backend/requirements.txt"
cd "$APP_ROOT/backend"
set -a; source /etc/agentx/agentx.env; set +a
"$VENV/bin/alembic" upgrade head
systemctl restart agentx
sleep 2
systemctl --no-pager --full status agentx || true
