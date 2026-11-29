#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$ROOT/frontend"
npm install --no-audit --no-fund
VITE_API_URL=/api npm run build

cd "$ROOT/backend"
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
