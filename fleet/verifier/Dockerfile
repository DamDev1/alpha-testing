FROM alphasync-mt5-terminal:latest

ENV DEBIAN_FRONTEND=noninteractive \
    WINEDEBUG=-all \
    DISPLAY=:99 \
    WINEPREFIX=/opt/mt5/wineprefix \
    WINEARCH=win64 \
    PYTHON_INSTALLER_URL="https://www.python.org/ftp/python/3.11.9/python-3.11.9-amd64.exe"

# Ensure MetaTrader 5 terminal exists at C:\Program Files\MetaTrader 5 inside Wine prefix
RUN mkdir -p "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5" && \
    if [ ! -f "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5/terminal64.exe" ] && [ -f "/opt/mt5/terminal/terminal64.exe" ]; then \
      cp -a /opt/mt5/terminal/. "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5/"; \
    fi

# Install Windows Python 3.11 inside Wine so the MetaTrader5 Python API runs natively on Ubuntu
WORKDIR /app/worker
COPY worker/requirements.txt /app/worker/requirements.txt

RUN curl -fsSL "${PYTHON_INSTALLER_URL}" -o /tmp/python-amd64.exe && \
    xvfb-run -a wine /tmp/python-amd64.exe /quiet InstallAllUsers=1 PrependPath=1 Include_test=0 && \
    wineserver -w && \
    rm -f /tmp/python-amd64.exe && \
    xvfb-run -a wine python -m pip install --no-cache-dir --upgrade pip && \
    xvfb-run -a wine python -m pip install --no-cache-dir -r /app/worker/requirements.txt && \
    wineserver -w

COPY worker /app/worker
COPY fleet/verifier/entrypoint.sh /opt/mt5/verifier-entrypoint.sh
RUN chmod +x /opt/mt5/verifier-entrypoint.sh

ENV PORT=8009 \
    EXECUTION_MODE=fleet \
    MT5_TERMINAL_PATH="C:/Program Files/MetaTrader 5/terminal64.exe"

EXPOSE 8009

HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8009/health >/dev/null || exit 1

ENTRYPOINT ["/opt/mt5/verifier-entrypoint.sh"]
