FROM alphasync-mt5-terminal:latest

ENV DEBIAN_FRONTEND=noninteractive \
    WINEDEBUG=-all \
    PYTHONUNBUFFERED=1 \
    DISPLAY=:99 \
    WINEPREFIX=/opt/mt5/wineprefix \
    WINEARCH=win64

# Ensure MetaTrader 5 terminal exists at C:\Program Files\MetaTrader 5 inside Wine prefix
RUN mkdir -p "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5" && \
    if [ ! -f "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5/terminal64.exe" ] && [ -f "/opt/mt5/terminal/terminal64.exe" ]; then \
      cp -a /opt/mt5/terminal/. "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5/"; \
    fi

# Install curl inside container (may already exist from base)
RUN apt-get update -qq && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

# Download Windows Python 3.10.11 (best Wine compatibility)
RUN curl -fsSL "https://www.python.org/ftp/python/3.10.11/python-3.10.11-amd64.exe" \
      -o /tmp/python-amd64.exe

# Install Python inside Wine (silent install)
RUN xvfb-run -a wine /tmp/python-amd64.exe /quiet InstallAllUsers=1 PrependPath=1 Include_test=0 ; \
    wineserver -w ; \
    rm -f /tmp/python-amd64.exe

# Upgrade pip
RUN xvfb-run -a wine python -m pip install --no-cache-dir --upgrade pip ; \
    wineserver -w

# Install Python dependencies
WORKDIR /app/worker
COPY worker/requirements.txt /app/worker/requirements.txt
RUN xvfb-run -a wine python -m pip install --no-cache-dir -r /app/worker/requirements.txt ; \
    wineserver -w

COPY worker /app/worker
COPY fleet/verifier/entrypoint.sh /opt/mt5/verifier-entrypoint.sh
RUN chmod +x /opt/mt5/verifier-entrypoint.sh

ENV PORT=8009 \
    EXECUTION_MODE=fleet \
    MT5_TERMINAL_PATH="C:/Program Files/MetaTrader 5/terminal64.exe"

EXPOSE 8009

HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8009/health > /dev/null || exit 1

ENTRYPOINT ["/opt/mt5/verifier-entrypoint.sh"]
