#!/usr/bin/env bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"

command -v python3 >/dev/null 2>&1 || { echo 'python3 is required.' >&2; exit 1; }
command -v npm >/dev/null 2>&1 || { echo 'Node.js and npm are required.' >&2; exit 1; }

if [[ ! -d "$BACKEND/.venv" ]]; then python3 -m venv "$BACKEND/.venv"; fi
PYTHON="$BACKEND/.venv/bin/python"

if [[ ! -f "$BACKEND/.env" ]]; then
  echo 'No backend/.env found. Existing shell or hosting environment variables will be used.'
  echo 'For local Groq access only, copy the root .env.example to backend/.env and fill it locally.'
fi

"$PYTHON" -m pip install --upgrade pip
"$PYTHON" -m pip install -r "$BACKEND/requirements.txt"

if [[ ! -d "$FRONTEND/node_modules/vite" ]]; then (cd "$FRONTEND" && npm install); fi
(cd "$FRONTEND" && VITE_API_URL=/api npm run build)

cd "$BACKEND"
export AUTO_CREATE_SCHEMA=false
"$PYTHON" -m alembic upgrade head

echo
echo 'AgentX Commerce is starting with Uvicorn.'
echo 'Workspace: http://127.0.0.1:8000'
echo 'Health:    http://127.0.0.1:8000/health'
echo 'Create an account or sign in from inside the workspace.'
exec "$PYTHON" -m uvicorn app.main:app --host "${HOST:-127.0.0.1}" --port "${PORT:-8000}"
