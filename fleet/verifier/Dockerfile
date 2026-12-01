FROM alphasync-mt5-terminal:latest AS mt5-base

FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive \
    WINEDEBUG=-all \
    WINEDLLOVERRIDES="mscoree=d;mshtml=d" \
    PYTHONUNBUFFERED=1 \
    DISPLAY=:99 \
    WINEPREFIX=/opt/mt5/wineprefix \
    WINEARCH=win64

# Install Ubuntu 24.04 native Wine 9.0 WITH recommended libs (fonts, TLS/gnutls, X11/GL needed by terminal64.exe)
RUN (sed -i 's|http://archive.ubuntu.com/ubuntu|http://de.archive.ubuntu.com/ubuntu|g; s|http://security.ubuntu.com/ubuntu|http://de.archive.ubuntu.com/ubuntu|g' /etc/apt/sources.list.d/ubuntu.sources 2>/dev/null || true) && \
    printf 'Acquire::ForceIPv4 "true";\nAcquire::Retries "3";\nAcquire::http::Timeout "20";\n' > /etc/apt/apt.conf.d/99custom && \
    dpkg --add-architecture i386 && \
    apt-get update -qq && \
    apt-get install -y \
      ca-certificates \
      curl \
      fonts-liberation \
      procps \
      unzip \
      xauth \
      xvfb \
      wine \
      wine64 \
      wine32:i386 \
      winbind && \
    rm -rf /var/lib/apt/lists/* && \
    wine --version

# 1) Initialize clean Wine 9.0 prefix in Windows 10 mode (required by MT5 build 4000+ IPC)
RUN mkdir -p "${WINEPREFIX}" && \
    ulimit -n 4096 && \
    wineboot --init && \
    wineserver -w && \
    wine reg add "HKEY_CURRENT_USER\\Software\\Wine" /v Version /t REG_SZ /d "win10" /f && \
    (wineserver -k || true)

# 2) Copy pre-installed MT5 terminal from mt5-base
COPY --from=mt5-base /opt/mt5/terminal /opt/mt5/terminal
RUN mkdir -p "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5" && \
    cp -a /opt/mt5/terminal/. "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5/"

# 3) Extract official Windows embeddable Python 3.10.11 directly
RUN mkdir -p "${WINEPREFIX}/drive_c/Python310" && \
    curl -fsSL "https://www.python.org/ftp/python/3.10.11/python-3.10.11-embed-amd64.zip" -o /tmp/python-embed.zip && \
    unzip -q /tmp/python-embed.zip -d "${WINEPREFIX}/drive_c/Python310" && \
    rm -f /tmp/python-embed.zip && \
    sed -i 's/^#import site/import site/' "${WINEPREFIX}/drive_c/Python310/python310._pth"

# 4) Install pip inside Wine 9.0
RUN curl -fsSL "https://bootstrap.pypa.io/get-pip.py" -o "${WINEPREFIX}/drive_c/Python310/get-pip.py" && \
    ulimit -n 4096 && \
    wine "C:\\Python310\\python.exe" "C:\\Python310\\get-pip.py" --no-warn-script-location && \
    (wineserver -k || true) && \
    rm -f "${WINEPREFIX}/drive_c/Python310/get-pip.py"

# 5) Install Python dependencies (pin numpy<2 for MetaTrader5 compatibility) and verify all imports
WORKDIR /app/worker
COPY worker/requirements.txt /app/worker/requirements.txt
RUN ulimit -n 4096 && \
    wine "C:\\Python310\\python.exe" -m pip install --no-cache-dir "numpy<2" -r /app/worker/requirements.txt && \
    wine "C:\\Python310\\python.exe" -c "import MetaTrader5, pymongo, cryptography, colorama, dotenv; print('VERIFIER_DEPS_OK')" && \
    (wineserver -k || true)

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
