#!/usr/bin/env bash
set -Eeuo pipefail
if [[ "${EUID}" -ne 0 ]]; then
  echo "Run with: sudo bash aws-lightsail/backup-local-db.sh" >&2
  exit 1
fi
BACKUP_DIR="/var/backups/agentx"
install -d -o root -g root -m 0700 "$BACKUP_DIR"
FILE="$BACKUP_DIR/agentx-$(date -u +%Y%m%dT%H%M%SZ).dump"
runuser -u postgres -- pg_dump --format=custom --no-owner --no-acl agentx > "$FILE"
chmod 0600 "$FILE"
echo "Database backup created: $FILE"
