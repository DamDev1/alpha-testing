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

# Auto-resolve Exness `m` symbol suffix so MT5 chart sync never times out
RAW_SYM="${DEFAULT_SYMBOL:-}"
if [ -z "${RAW_SYM}" ] || [ "$(printf '%s' "${RAW_SYM}" | tr '[:lower:]' '[:upper:]')" = "EURUSD" ]; then
  if printf '%s' "${MT5_SERVER}" | grep -qi "exness"; then
    RAW_SYM="EURUSDm"
  else
    RAW_SYM="EURUSD"
  fi
fi
export DEFAULT_SYMBOL="${RAW_SYM}"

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

# Copy pre-compiled EAs into MT5 portable Experts folder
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

# Materialize runtime startup INI, EA preset, and common.ini in native UTF-16LE BOM + CRLF
umask 077
python3 - <<'PYEOF'
import os
from pathlib import Path

def write_utf16le(path_str: str, content: str) -> None:
    normalized = content.replace('\r\n', '\n').replace('\n', '\r\n')
    Path(path_str).write_bytes(b'\xff\xfe' + normalized.encode('utf-16-le'))

replacements = {
    '${MT5_LOGIN}': os.environ.get('MT5_LOGIN', ''),
    '${MT5_PASSWORD}': os.environ.get('MT5_PASSWORD', ''),
    '${MT5_SERVER}': os.environ.get('MT5_SERVER', ''),
    '${EA_NAME}': os.environ.get('EA_NAME', 'AlphaSync_Copier'),
    '${DEFAULT_SYMBOL}': os.environ.get('DEFAULT_SYMBOL', 'EURUSD'),
    '${SIGNAL_SERVER_URL}': os.environ.get('SIGNAL_SERVER_URL', ''),
    '${SYNC_KEY}': os.environ.get('SYNC_KEY', ''),
    '${STRATEGY_ID}': os.environ.get('STRATEGY_ID', ''),
    '${ACCOUNT_KEY}': os.environ.get('ACCOUNT_KEY', ''),
    '${COPIER_USER_ID}': os.environ.get('COPIER_USER_ID', ''),
    '${EA_ALLOW_DEMO}': os.environ.get('EA_ALLOW_DEMO', 'false'),
}

def render(template_path: str) -> str:
    text = Path(template_path).read_text(encoding='utf-8')
    for k, v in replacements.items():
        text = text.replace(k, v)
    return text

mt5_dir = os.environ['MT5_DIR']
write_utf16le('/tmp/mt5-config.ini', render('/opt/mt5/mt5-config.ini.tmpl'))
write_utf16le(f'{mt5_dir}/MQL5/Presets/alphasync.set', render('/opt/mt5/ea-params.set.tmpl'))

common_ini = '\n'.join([
    '[Common]',
    'NewsEnable=0',
    'MaxBars=5000',
    '',
    '[Experts]',
    'AllowLiveTrading=1',
    'AllowDllImport=1',
    'Enabled=1',
    'Account=0',
    'Profile=0',
    'WebRequest=1',
    f"WebRequestUrl={os.environ.get('SIGNAL_SERVER_URL', '')}",
    '',
])
write_utf16le(f'{mt5_dir}/config/common.ini', common_ini)
PYEOF

# Start headless Xvfb virtual display
rm -f /tmp/.X99-lock
Xvfb "${DISPLAY}" -screen 0 1024x768x16 -nolisten tcp &
XVFB_PID=$!
sleep 1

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

echo "[entrypoint] Starting persistent MT5 terminal (${ROLE_UPPER}, login=${MT5_LOGIN}, server=${MT5_SERVER}, symbol=${DEFAULT_SYMBOL}, ea=${EA_NAME})..."

# Self-healing terminal supervisor loop
while true; do
  wine "${MT5_DIR}/terminal64.exe" /portable /config:"Z:\\tmp\\mt5-config.ini" &
  TERM_PID=$!
  wait "${TERM_PID}" || true
  echo "[entrypoint] terminal64.exe exited; restarting in 5s..."
  sleep 5
done
