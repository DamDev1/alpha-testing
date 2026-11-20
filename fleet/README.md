# AlphaSync MT5 Fleet Infrastructure (Option 1)

This directory contains the self-hosted, multi-node MT5 terminal fleet architecture designed to scale AlphaSync to **1,000 active Real Traders + 10,000 Copy Traders (11,000 persistent MT5 accounts)** while preserving a 24/7 phone-only user experience and any-broker support.

## Architecture Overview

```
Users / Phones
   │  (Next.js Web App + Targeted SSE /api/events)
   ▼
Next.js API + lib/fleet.ts ───► Fleet Orchestrator (:8011)
   │                                │  Spawns 1 Docker MT5 room per active account
   │                                ▼
   │                     Docker VPS Nodes (#1 ... #N)
   │                       ├── Master Container (AlphaSync_Master.ex5)
   │                       └── Copier Containers (AlphaSync_Copier.ex5)
   │                                │  Pure MQL5 WebRequest (no DLLs)
   ▼                                ▼
Cloud Signal Server (:8010) ◄───► Redis (:6379) + MongoDB
```

## Components

1. **`mt5-ea/`** — Pure MQL5 Expert Advisors (`AlphaSync_Master.mq5` and `AlphaSync_Copier.mq5`) using `OnTradeTransaction`, `WebRequest`, automatic broker symbol suffix/prefix mapping (`XAUUSD` ↔ `XAUUSDm`/`XAUUSD.raw`/`GOLD`), proportional/fixed lot sizing, emergency stop equity, and live `ACCOUNT_TRADE_MODE_REAL` protection.
2. **`fleet/signal-server/`** — Stateless Node.js + Redis Signal Server handling sub-second trade fan-out, sequence-tracked copier polling, execution persistence, and targeted per-user SSE (`GET /events?userId=...`).
3. **`fleet/mt5-container/`** — Headless Ubuntu + Xvfb + Wine + MetaTrader 5 Docker container template (`320 MB` RAM cap per account).
4. **`fleet/orchestrator/`** — Multi-node Docker Engine orchestrator supporting horizontal scaling across unlimited VPS worker servers (`FLEET_NODES`).

---

## Local Windows Laptop Mode (No Docker / VPS Needed)

To run the full hands-free system right on your Windows laptop (where connecting a Master or Copy Trader on `http://localhost:3000` automatically compiles the EAs and launches isolated portable MT5 windows for each account):

1. Ensure `.env.local` has:
   ```env
   EXECUTION_MODE=fleet
   SIGNAL_SERVER_URL=http://127.0.0.1:8010
   FLEET_ORCHESTRATOR_URL=http://127.0.0.1:8011
   FLEET_API_KEY=local-dev-fleet-secret
   ALLOW_DEMO_MT5=true
   ```
2. Run the helper script from PowerShell:
   ```powershell
   powershell -ExecutionPolicy Bypass -File fleet\start-local-windows.ps1
   ```
3. Start Next.js (`npm run dev`), connect your Trader(s) & Copy Trader(s) at `http://localhost:3000`, and take a trade on your phone.

---

## Step-by-Step Production VPS Deployment Guide

### 1. Compile the Expert Advisors (One-Time)
1. Open MetaEditor on Windows or Wine, open `mt5-ea/AlphaSync_Master.mq5` and `mt5-ea/AlphaSync_Copier.mq5`, and compile both (`F7`) to produce `.ex5` binaries.
2. Place `AlphaSync_Master.ex5` and `AlphaSync_Copier.ex5` (and optionally a portable MT5 directory) where the container image can mount or bake them.

### 2. Build the Headless MT5 Container Image
On a Linux VPS with Docker installed:
```bash
docker build -t alphasync-mt5-terminal:latest --build-arg BAKE_MT5=1 ./fleet/mt5-container
```
*(Or copy your pre-configured portable MT5 directory + `.ex5` files into the image before pushing to your private registry.)*

### 3. Start the Control Plane (Redis + Signal Server + Orchestrator)
Create a `.env` file alongside `fleet/docker-compose.yml` containing `FLEET_API_KEY`, `MONGODB_URI`, and `FLEET_NODES`, then run:
```bash
cd fleet
docker compose up -d --build
```
Verify health:
```bash
curl http://localhost:8010/health
curl http://localhost:8011/health
```

### 4. Configure Next.js Environment Variables
Add these environment variables in `.env.local` (for local testing) or your Next.js production host:
```env
EXECUTION_MODE=fleet
SIGNAL_SERVER_URL=https://signals.yourdomain.com
FLEET_ORCHESTRATOR_URL=https://orchestrator.yourdomain.com
FLEET_API_KEY=<same-secret-as-fleet>
CRON_SECRET=<random-cron-secret>
MONGODB_MAX_POOL_SIZE=50
```
Leave `EXECUTION_MODE=legacy` (or unset) on local Windows dev to continue using `worker/worker_copier.py`.

### 5. Schedule Background Maintenance Cron
Trigger `/api/cron/maintenance` once per minute via Vercel Cron, Linux crontab, or an external scheduler:
```bash
curl -fsS -X POST https://app.yourdomain.com/api/cron/maintenance \
  -H "Authorization: Bearer $CRON_SECRET"
```

### 6. Scaling Across Multiple VPS "Buildings"
Each 64 GB RAM VPS safely hosts ~140–180 MT5 containers (`320 MB` each + Linux/Docker headroom). To add more capacity, start Docker TLS/private-VPN API on each VPS node and add them to `FLEET_NODES`:
```env
FLEET_NODES=vps-eu-1=https://10.10.0.11:2376|capacity=160,vps-eu-2=https://10.10.0.12:2376|capacity=160
```
The orchestrator automatically places new MT5 rooms onto the healthiest node with the most free space.
