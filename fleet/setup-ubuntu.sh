#!/usr/bin/env bash
# ============================================================
# AlphaSync Fleet — Ubuntu VPS One-Shot Setup
# Run as root on a fresh Ubuntu 22.04 / 24.04 / 26.04 server
# ============================================================
set -euo pipefail

REPO_URL="https://github.com/DamDev1/alpha-testing.git"
INSTALL_DIR="/opt/alphasync"
BRANCH="master"

echo "========================================="
echo " AlphaSync Fleet — VPS Setup"
echo "========================================="

# ── 1. System packages ──────────────────────────────────────
echo "→ Installing system packages..."
apt-get update -qq
apt-get install -y -qq git curl ufw ca-certificates

# ── 2. Docker (skip if already installed) ────────────────────
if ! command -v docker &>/dev/null; then
  echo "→ Installing Docker..."
  curl -fsSL https://get.docker.com | sh
else
  echo "→ Docker already installed: $(docker --version)"
fi

# ── 3. Firewall ─────────────────────────────────────────────
echo "→ Configuring firewall..."
ufw allow OpenSSH
ufw allow 8009/tcp   # Verifier
ufw allow 8010/tcp   # Signal Server
ufw allow 8011/tcp   # Fleet Orchestrator
ufw --force enable

# ── 4. Clone repo ───────────────────────────────────────────
if [ -d "$INSTALL_DIR/.git" ]; then
  echo "→ Repo already cloned, pulling latest..."
  cd "$INSTALL_DIR"
  git pull --ff-only origin "$BRANCH"
else
  echo "→ Cloning repo..."
  git clone --branch "$BRANCH" "$REPO_URL" "$INSTALL_DIR"
  cd "$INSTALL_DIR"
fi

# ── 5. Environment file ────────────────────────────────────
if [ ! -f fleet/.env ]; then
  echo ""
  echo "⚠  fleet/.env not found — creating from .env.example"
  echo "   You MUST edit fleet/.env with real secrets before the fleet works."
  echo ""
  cp fleet/.env.example fleet/.env
fi

# ── 6. Build MT5 terminal base image (repo-root context) ───
echo "→ Building MT5 terminal base image (this takes 5-15 minutes the first time)..."
docker build \
  -t alphasync-mt5-terminal:latest \
  -f fleet/mt5-container/Dockerfile \
  .

# ── 7. Build & start all services ──────────────────────────
echo "→ Building and starting fleet services..."
cd fleet
docker compose up -d --build

# ── 8. Health check ─────────────────────────────────────────
echo ""
echo "→ Waiting 15s for services to start..."
sleep 15

echo ""
echo "Service health:"
for svc in verifier:8009 signal-server:8010 orchestrator:8011; do
  name="${svc%%:*}"
  port="${svc##*:}"
  status=$(curl -s -o /dev/null -w "%{http_code}" "http://127.0.0.1:${port}/health" || echo "fail")
  if [ "$status" = "200" ]; then
    echo "  ✓ ${name} (port ${port}) — healthy"
  else
    echo "  ✗ ${name} (port ${port}) — ${status} (check: docker logs alphasync-${name})"
  fi
done

echo ""
echo "========================================="
echo " Setup complete!"
echo ""
echo " Next steps:"
echo "   1. Edit fleet/.env with your real secrets"
echo "   2. Restart:  cd /opt/alphasync/fleet && docker compose down && docker compose up -d"
echo "   3. Test:     curl http://$(hostname -I | awk '{print $1}'):8010/health"
echo "========================================="
