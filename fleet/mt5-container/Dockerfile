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
             /opt/mt5/wineprefix

# Optional: download official MetaTrader 5 web installer during image build when BAKE_MT5=1
# Note: in automated fleet builds, supply a pre-extracted portable MT5 terminal directory
# at fleet/mt5-container/mt5-terminal/ or pass --build-arg BAKE_MT5=1 on an X11/Wine host.
ARG MT5_SETUP_URL="https://download.mql5.com/cdn/web/metaquotes.software.corp/mt5/mt5setup.exe"
ARG BAKE_MT5=0
RUN if [ "$BAKE_MT5" = "1" ]; then \
      curl -fsSL "$MT5_SETUP_URL" -o /tmp/mt5setup.exe && \
      xvfb-run -a wine /tmp/mt5setup.exe /auto && \
      rm -f /tmp/mt5setup.exe; \
    fi

# Copy Expert Advisor sources (mount or bake compiled .ex5 files into /opt/mt5/ea-bin)
COPY mt5-config.ini.tmpl /opt/mt5/mt5-config.ini.tmpl
COPY ea-params.set.tmpl /opt/mt5/ea-params.set.tmpl
COPY entrypoint.sh /opt/mt5/entrypoint.sh
RUN chmod +x /opt/mt5/entrypoint.sh

# Default runtime parameters (all credentials supplied securely at runtime via env vars)
ENV ALPHASYNC_ROLE=COPIER \
    MT5_LOGIN="" \
    MT5_SERVER="" \
    MT5_PASSWORD="" \
    SIGNAL_SERVER_URL="http://signal-server:8010" \
    SYNC_KEY="" \
    STRATEGY_ID="" \
    ACCOUNT_KEY="" \
    COPIER_USER_ID="" \
    ALLOW_DEMO_MT5="false"

HEALTHCHECK --interval=30s --timeout=10s --start-period=45s --retries=3 \
  CMD pgrep -f "terminal64.exe" >/dev/null || exit 1

ENTRYPOINT ["/opt/mt5/entrypoint.sh"]
