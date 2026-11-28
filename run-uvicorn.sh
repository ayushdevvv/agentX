#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"

command -v python3 >/dev/null 2>&1 || { echo 'python3 is required.' >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo 'Node.js and npm are required.' >&2; exit 1; }

if [[ ! -d "$BACKEND/.venv" ]]; then
  python3 -m venv "$BACKEND/.venv"
fi
PYTHON="$BACKEND/.venv/bin/python"

if [[ ! -f "$BACKEND/.env" ]]; then
  cp "$BACKEND/.env.example" "$BACKEND/.env"
  echo 'Created backend/.env. Add optional LLM credentials there if needed.'
fi

"$PYTHON" -m pip install --upgrade pip
"$PYTHON" -m pip install -r "$BACKEND/requirements.txt"

if [[ ! -d "$FRONTEND/node_modules" ]]; then
  (cd "$FRONTEND" && npm install)
fi

(cd "$FRONTEND" && VITE_API_URL=/api npm run build)

cd "$BACKEND"
export AUTO_CREATE_SCHEMA=false
"$PYTHON" -m alembic upgrade head

echo
echo 'AgentX Commerce is starting with Uvicorn (no Docker).'
echo 'Workspace: http://127.0.0.1:8000'
echo 'API docs:  http://127.0.0.1:8000/docs'
echo 'Health:    http://127.0.0.1:8000/health'
exec "$PYTHON" -m uvicorn app.main:app --host "${HOST:-127.0.0.1}" --port "${PORT:-8000}"
