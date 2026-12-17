#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export APP_ENV=production
export HOST=0.0.0.0
export PORT="${PORT:-8787}"
if [[ -x .venv/bin/python ]]; then
  PY=.venv/bin/python
else
  PY=python3
fi
echo "Starting 寻根江南 on http://0.0.0.0:${PORT}"
exec "$PY" -m uvicorn server:app --host 0.0.0.0 --port "$PORT" --workers 2
