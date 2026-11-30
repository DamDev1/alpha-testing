FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive \
    WINEDEBUG=-all \
    DISPLAY=:99 \
    WINEPREFIX=/opt/mt5/wineprefix \
    WINEARCH=win64 \
    MT5_DIR=/opt/mt5/terminal \
    MT5_DATA_DIR=/opt/mt5/terminal

RUN dpkg --add-architecture i386 && \
    apt-get update && \
    apt-get install -y --no-install-recommends \
      ca-certificates \
      curl \
      gettext-base \
      procps \
      python3 \
      xvfb \
      wine \
      wine64 \
      wine32 \
      winbind && \
    rm -rf /var/lib/apt/lists/*

# Pre-create headless MT5 portable directories
RUN mkdir -p /opt/mt5/terminal/MQL5/Experts/AlphaSync \
             /opt/mt5/terminal/MQL5/Presets \
             /opt/mt5/terminal/config \
             /opt/mt5/ea-bin \
             /opt/mt5/wineprefix

# Initialize Wine prefix once and optionally install MetaTrader 5 terminal binaries
ARG MT5_SETUP_URL="https://download.mql5.com/cdn/web/metaquotes.software.corp/mt5/mt5setup.exe"
ARG BAKE_MT5=1
RUN wineboot --init && wineserver -w && \
    if [ "$BAKE_MT5" = "1" ]; then \
      curl -fsSL "$MT5_SETUP_URL" -o /tmp/mt5setup.exe && \
      xvfb-run -a wine /tmp/mt5setup.exe /auto || true && \
      for i in $(seq 1 60); do \
        TERM_EXE="$(find "$WINEPREFIX/drive_c" -iname "terminal64.exe" -type f 2>/dev/null | head -n 1 || true)"; \
        if [ -n "$TERM_EXE" ]; then break; fi; \
        sleep 2; \
      done && \
      wineserver -k || true && \
      TERM_EXE="$(find "$WINEPREFIX/drive_c" -iname "terminal64.exe" -type f 2>/dev/null | head -n 1 || true)"; \
      if [ -n "$TERM_EXE" ]; then \
        cp -a "$(dirname "$TERM_EXE")"/. /opt/mt5/terminal/; \
      else \
        echo "WARNING: terminal64.exe was not found after mt5setup.exe; mount /opt/mt5/terminal at runtime." >&2; \
      fi && \
      rm -f /tmp/mt5setup.exe; \
    fi

# Copy compiled Expert Advisors + sources (repo-root Docker build context)
COPY mt5-ea/*.ex5 mt5-ea/*.mq5 /opt/mt5/ea-bin/

# Copy templates and container entrypoint
COPY fleet/mt5-container/mt5-config.ini.tmpl /opt/mt5/mt5-config.ini.tmpl
COPY fleet/mt5-container/ea-params.set.tmpl /opt/mt5/ea-params.set.tmpl
COPY fleet/mt5-container/entrypoint.sh /opt/mt5/entrypoint.sh
RUN chmod +x /opt/mt5/entrypoint.sh

# Default runtime parameters (credentials supplied only at runtime via env vars)
ENV ALPHASYNC_ROLE=COPIER \
    MT5_LOGIN="" \
    MT5_SERVER="" \
    MT5_PASSWORD="" \
    SIGNAL_SERVER_URL="http://signal-server:8010" \
    SYNC_KEY="" \
    STRATEGY_ID="" \
    ACCOUNT_KEY="" \
    COPIER_USER_ID="" \
    DEFAULT_SYMBOL="EURUSD" \
    ALLOW_DEMO_MT5="false"

HEALTHCHECK --interval=30s --timeout=10s --start-period=45s --retries=3 \
  CMD pgrep -f "terminal64.exe" >/dev/null || exit 1

ENTRYPOINT ["/opt/mt5/entrypoint.sh"]
