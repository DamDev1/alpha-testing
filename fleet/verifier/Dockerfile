FROM alphasync-mt5-terminal:latest AS mt5-base

FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive \
    WINEDEBUG=-all \
    WINEDLLOVERRIDES="mscoree=d;mshtml=d" \
    PYTHONUNBUFFERED=1 \
    DISPLAY=:99 \
    WINEPREFIX=/opt/mt5/wineprefix \
    WINEARCH=win64 \
    PATH="/opt/wine-stable/bin:${PATH}"

# Base tools + Xvfb + multi-arch i386 for WineHQ (use fast German mirror + IPv4 + retries)
RUN sed -i 's|http://archive.ubuntu.com/ubuntu/|http://de.archive.ubuntu.com/ubuntu/|g; s|http://security.ubuntu.com/ubuntu/|http://de.archive.ubuntu.com/ubuntu/|g' /etc/apt/sources.list && \
    printf 'Acquire::ForceIPv4 "true";\nAcquire::Retries "3";\nAcquire::http::Timeout "20";\n' > /etc/apt/apt.conf.d/99custom && \
    dpkg --add-architecture i386 && \
    apt-get update -qq && \
    apt-get install -y --no-install-recommends \
      ca-certificates \
      curl \
      gnupg2 \
      procps \
      unzip \
      xauth \
      xvfb && \
    rm -rf /var/lib/apt/lists/*

# Install modern WineHQ Stable (implements modern UCRT functions like fetestexcept needed by numpy/MetaTrader5)
RUN mkdir -p /etc/apt/keyrings && \
    curl -fsSL "https://dl.winehq.org/wine-builds/winehq.key" -o /etc/apt/keyrings/winehq-archive.key && \
    curl -fsSL "https://dl.winehq.org/wine-builds/ubuntu/dists/jammy/winehq-jammy.sources" -o /etc/apt/sources.list.d/winehq-jammy.sources && \
    apt-get update -qq && \
    apt-get install -y --install-recommends winehq-stable && \
    rm -rf /var/lib/apt/lists/* && \
    wine --version

# 1) Initialize a clean Wine prefix FIRST (kill background Wine daemons after init so wineserver -w doesn't hang)
RUN rm -rf "${WINEPREFIX}" && \
    mkdir -p "${WINEPREFIX}" && \
    ulimit -n 4096 && \
    (timeout 25 wineboot --init || true) && \
    (wineserver -k || true) && \
    test -f "${WINEPREFIX}/system.reg" && \
    test -f "${WINEPREFIX}/drive_c/windows/system32/kernel32.dll" && \
    (timeout 20 wine reg add "HKLM\\Software\\Microsoft\\Windows NT\\CurrentVersion\\AeDebug" /v Auto /t REG_SZ /d "0" /f || true) && \
    (wineserver -k || true)

# 2) Copy pre-installed MT5 terminal AFTER prefix is initialized
COPY --from=mt5-base /opt/mt5/terminal /opt/mt5/terminal
RUN mkdir -p "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5" && \
    cp -a /opt/mt5/terminal/. "${WINEPREFIX}/drive_c/Program Files/MetaTrader 5/"

# 3) Extract official Windows embeddable Python 3.10.11 directly (no GUI installer)
RUN mkdir -p "${WINEPREFIX}/drive_c/Python310" && \
    curl -fsSL "https://www.python.org/ftp/python/3.10.11/python-3.10.11-embed-amd64.zip" -o /tmp/python-embed.zip && \
    unzip -q /tmp/python-embed.zip -d "${WINEPREFIX}/drive_c/Python310" && \
    rm -f /tmp/python-embed.zip && \
    sed -i 's/^#import site/import site/' "${WINEPREFIX}/drive_c/Python310/python310._pth"

# 4) Install pip using get-pip.py inside Wine
RUN curl -fsSL "https://bootstrap.pypa.io/get-pip.py" -o "${WINEPREFIX}/drive_c/Python310/get-pip.py" && \
    ulimit -n 4096 && \
    timeout 120 wine "C:\\Python310\\python.exe" "C:\\Python310\\get-pip.py" --no-warn-script-location && \
    (wineserver -k || true) && \
    rm -f "${WINEPREFIX}/drive_c/Python310/get-pip.py"

# 5) Install Python dependencies and verify imports succeed cleanly
WORKDIR /app/worker
COPY worker/requirements.txt /app/worker/requirements.txt
RUN ulimit -n 4096 && \
    timeout 180 wine "C:\\Python310\\python.exe" -m pip install --no-cache-dir -r /app/worker/requirements.txt && \
    timeout 60 wine "C:\\Python310\\python.exe" -c "import MetaTrader5, pymongo, cryptography, colorama, dotenv; print('VERIFIER_DEPS_OK')" && \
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
