FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=8009 \
    EXECUTION_MODE=fleet \
    MT5_BRIDGE_HOST=mt5-vnc \
    MT5_BRIDGE_PORT=8001

RUN apt-get update -qq && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app/worker

# Install Linux-native dependencies + mt5linux RPyC bridge (connects to gmag11/metatrader5_vnc:8001)
RUN pip install --no-cache-dir \
      "mt5linux>=0.1.9" \
      "numpy<2" \
      "pymongo>=4.6.1" \
      "cryptography>=41.0.7" \
      "colorama>=0.4.6" \
      "python-dotenv>=1.0.0"

COPY worker /app/worker

EXPOSE 8009

HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8009/health > /dev/null || exit 1

CMD ["python", "-u", "server.py"]
