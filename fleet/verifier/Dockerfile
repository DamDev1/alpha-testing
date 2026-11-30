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

# Install curl and unzip
RUN apt-get update -qq && \
    apt-get install -y --no-install-recommends curl unzip && \
    rm -rf /var/lib/apt/lists/*

# Extract official Windows embeddable Python 3.10.11 directly (no GUI installer needed)
RUN mkdir -p "${WINEPREFIX}/drive_c/Python310" && \
    curl -fsSL "https://www.python.org/ftp/python/3.10.11/python-3.10.11-embed-amd64.zip" -o /tmp/python-embed.zip && \
    unzip -q /tmp/python-embed.zip -d "${WINEPREFIX}/drive_c/Python310" && \
    rm -f /tmp/python-embed.zip && \
    sed -i 's/^#import site/import site/' "${WINEPREFIX}/drive_c/Python310/python310._pth"

# Install pip using get-pip.py inside Wine
RUN curl -fsSL "https://bootstrap.pypa.io/get-pip.py" -o "${WINEPREFIX}/drive_c/Python310/get-pip.py" && \
    xvfb-run -a wine "C:\\Python310\\python.exe" "C:\\Python310\\get-pip.py" --no-warn-script-location && \
    wineserver -w && \
    rm -f "${WINEPREFIX}/drive_c/Python310/get-pip.py"

# Install Python dependencies and verify imports succeed
WORKDIR /app/worker
COPY worker/requirements.txt /app/worker/requirements.txt
RUN xvfb-run -a wine "C:\\Python310\\python.exe" -m pip install --no-cache-dir -r /app/worker/requirements.txt && \
    xvfb-run -a wine "C:\\Python310\\python.exe" -c "import MetaTrader5, pymongo, cryptography, colorama, dotenv; print('VERIFIER_DEPS_OK')" && \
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
