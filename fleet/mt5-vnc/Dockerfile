FROM gmag11/metatrader5_vnc:latest

# Pin Wine to 10.0.0.0~bookworm-1 (fixes MT5 "A debugger has been found running in your system" — gmag11 PR #36)
RUN mkdir -pm755 /etc/apt/keyrings && \
    wget -qO /etc/apt/keyrings/winehq-archive.key https://dl.winehq.org/wine-builds/winehq.key && \
    wget -qNP /etc/apt/sources.list.d/ https://dl.winehq.org/wine-builds/debian/dists/bookworm/winehq-bookworm.sources && \
    apt-get update -qq && \
    apt-get install -y --allow-downgrades --install-recommends \
      winehq-stable=10.0.0.0~bookworm-1 \
      wine-stable=10.0.0.0~bookworm-1 \
      wine-stable-amd64=10.0.0.0~bookworm-1 \
      wine-stable-i386=10.0.0.0~bookworm-1 && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/* && \
    wine --version

# Bypass buggy PyPI mt5linux 1.1.1 (SyntaxError on Python 3.11 line 1755) by launching Windows rpyc_classic directly on port 8001
RUN sed -i 's|python3 -m mt5linux --host 0.0.0.0 -p \$mt5server_port -w \$wine_executable python.exe &|$wine_executable python.exe -m rpyc.cli.rpyc_classic --host 0.0.0.0 -p $mt5server_port \&|g' /Metatrader/start.sh
