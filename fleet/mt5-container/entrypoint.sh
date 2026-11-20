#!/usr/bin/env bash
set -euo pipefail

# Never log sensitive credentials (MT5_PASSWORD, SYNC_KEY) to stdout/stderr.
if [ -z "${MT5_LOGIN:-}" ] || [ -z "${MT5_SERVER:-}" ] || [ -z "${MT5_PASSWORD:-}" ]; then
  echo "[entrypoint] ERROR: MT5_LOGIN, MT5_SERVER, and MT5_PASSWORD must be provided via environment." >&2
  exit 1
fi

export DISPLAY="${DISPLAY:-:99}"
export WINEPREFIX="${WINEPREFIX:-/opt/mt5/wineprefix}"
export MT5_DIR="${MT5_DIR:-/opt/mt5/terminal}"
export DEFAULT_SYMBOL="${DEFAULT_SYMBOL:-EURUSD}"

ROLE_UPPER="$(printf '%s' "${ALPHASYNC_ROLE:-COPIER}" | tr '[:lower:]' '[:upper:]')"
if [ "${ROLE_UPPER}" = "MASTER" ]; then
  export EA_NAME="AlphaSync_Master"
else
  export EA_NAME="AlphaSync_Copier"
fi

if [ "${ALLOW_DEMO_MT5:-false}" = "true" ]; then
  export EA_ALLOW_DEMO="true"
else
  export EA_ALLOW_DEMO="false"
fi

mkdir -p "${MT5_DIR}/MQL5/Experts/AlphaSync" "${MT5_DIR}/MQL5/Presets" "${MT5_DIR}/config"

# Copy pre-compiled EAs if provided via volume or baked path
if [ -d "/opt/mt5/ea-bin" ]; then
  cp -f /opt/mt5/ea-bin/*.ex5 "${MT5_DIR}/MQL5/Experts/AlphaSync/" 2>/dev/null || true
  cp -f /opt/mt5/ea-bin/*.mq5 "${MT5_DIR}/MQL5/Experts/AlphaSync/" 2>/dev/null || true
fi

# Auto-compile .mq5 to .ex5 if MetaEditor is available and .ex5 is missing
EXPERT_PATH="${MT5_DIR}/MQL5/Experts/AlphaSync/${EA_NAME}.ex5"
SRC_PATH="${MT5_DIR}/MQL5/Experts/AlphaSync/${EA_NAME}.mq5"
if [ ! -f "${EXPERT_PATH}" ] && [ -f "${SRC_PATH}" ] && [ -f "${MT5_DIR}/MetaEditor64.exe" ]; then
  echo "[entrypoint] Compiling ${EA_NAME}.mq5 headlessly via MetaEditor64.exe..."
  xvfb-run -a wine "${MT5_DIR}/MetaEditor64.exe" /compile:"Z:${SRC_PATH}" /log || true
fi

# Materialize runtime startup ini and EA preset securely into container memory/fs
umask 077
envsubst < /opt/mt5/mt5-config.ini.tmpl > /tmp/mt5-config.ini
envsubst < /opt/mt5/ea-params.set.tmpl > "${MT5_DIR}/MQL5/Presets/alphasync.set"

# Ensure WebRequest whitelist in MT5 config/common.ini includes SIGNAL_SERVER_URL
COMMON_INI="${MT5_DIR}/config/common.ini"
if [ -n "${SIGNAL_SERVER_URL:-}" ]; then
  if [ ! -f "${COMMON_INI}" ] || ! grep -qF "${SIGNAL_SERVER_URL}" "${COMMON_INI}"; then
    printf '\r\n[Experts]\r\nAllowLiveTrading=1\r\nAllowDllImport=0\r\nEnabled=1\r\nAccount=0\r\nProfile=0\r\nWebRequest=1\r\nWebRequestUrl=%s\r\n' "${SIGNAL_SERVER_URL}" >> "${COMMON_INI}"
  fi
fi

# Start headless Xvfb virtual display
Xvfb "${DISPLAY}" -screen 0 1024x768x16 -nolisten tcp &
XVFB_PID=$!

TERM_PID=""
cleanup() {
  echo "[entrypoint] Shutting down MT5 container (${ROLE_UPPER} #${MT5_LOGIN})..."
  if [ -n "${TERM_PID}" ] && kill -0 "${TERM_PID}" 2>/dev/null; then
    kill -TERM "${TERM_PID}" 2>/dev/null || true
    wait "${TERM_PID}" 2>/dev/null || true
  fi
  if kill -0 "${XVFB_PID}" 2>/dev/null; then
    kill -TERM "${XVFB_PID}" 2>/dev/null || true
  fi
  rm -f /tmp/mt5-config.ini
  exit 0
}
trap cleanup SIGTERM SIGINT

if [ ! -f "${MT5_DIR}/terminal64.exe" ]; then
  echo "[entrypoint] Waiting — ${MT5_DIR}/terminal64.exe is not mounted or baked yet. Mount portable MT5 into ${MT5_DIR}." >&2
  sleep 30
  exit 1
fi

echo "[entrypoint] Starting persistent MT5 terminal (${ROLE_UPPER}, login=${MT5_LOGIN}, server=${MT5_SERVER}, ea=${EA_NAME})..."

# Self-healing terminal supervisor loop
while true; do
  wine "${MT5_DIR}/terminal64.exe" /portable /config:/tmp/mt5-config.ini &
  TERM_PID=$!
  wait "${TERM_PID}" || true
  echo "[entrypoint] terminal64.exe exited; restarting in 5s..."
  sleep 5
done
