#!/bin/bash
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! curl --noproxy '*' -fsS --max-time 2 http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  if command -v brew >/dev/null && command -v ollama >/dev/null; then
    brew services start ollama || echo "Ollama недоступна. Можно выбрать каталог."
  else
    echo "Для Qwen установите Ollama по инструкции README.md. Каталог доступен без неё."
  fi
fi
cd "$(dirname "$0")"
if [ ! -x backend/.venv/bin/python ]; then
  python3.12 -m venv backend/.venv
fi
if ! cmp -s backend/requirements.txt backend/.venv/installed.txt; then
  backend/.venv/bin/python -m pip install -r backend/requirements.txt
  cp backend/requirements.txt backend/.venv/installed.txt
fi
if ! cmp -s frontend/package-lock.json frontend/node_modules/installed.json; then
  (cd frontend && npm ci && cp package-lock.json node_modules/installed.json)
fi
if [ ! -f backend/.env ]; then
  (umask 077; backend/.venv/bin/python -c 'import secrets; print("SECRET_KEY="+secrets.token_urlsafe(48)); print("ADMIN_PASSWORD="+secrets.token_urlsafe(24))' > backend/.env)
fi
(cd backend && exec .venv/bin/python -m uvicorn app.main:app) &
api=$!
trap 'kill "$api" 2>/dev/null || true' EXIT
for i in {1..40}; do
  kill -0 "$api"
  if curl -fs http://127.0.0.1:8000/health >/dev/null; then break; fi
  sleep .25
done
cd frontend
node node_modules/vite/bin/vite.js --host 127.0.0.1 --open
