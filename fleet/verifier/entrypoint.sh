#!/usr/bin/env bash
set -euo pipefail

export DISPLAY="${DISPLAY:-:99}"
export WINEPREFIX="${WINEPREFIX:-/opt/mt5/wineprefix}"
export EXECUTION_MODE="${EXECUTION_MODE:-fleet}"
export PORT="${PORT:-8009}"
export PYTHONUNBUFFERED=1
export PYTHONUTF8=1
export PYTHONIOENCODING=utf-8

ulimit -n 4096 || true

rm -f /tmp/.X99-lock
Xvfb "${DISPLAY}" -screen 0 1024x768x16 -nolisten tcp &
XVFB_PID=$!
sleep 1

# Keep persistent wineserver running so MetaTrader5 Python calls stay fast
wineserver -p || true

cleanup() {
  echo "[verifier] Shutting down Wine MT5 Verifier..."
  wineserver -k || true
  if kill -0 "${XVFB_PID}" 2>/dev/null; then
    kill -TERM "${XVFB_PID}" 2>/dev/null || true
  fi
  exit 0
}
trap cleanup SIGTERM SIGINT

cd /app/worker
exec wine "C:\\Python310\\python.exe" -u server.py
