# AlphaSync — Windows Laptop & VPS Deployment Guide

Complete reference covering **Sync Agents ($10/mo)**, **Legacy vs. Fleet MT5 execution modes**, **local laptop testing**, **Vercel + Cloudflare Tunnel testing**, and **production Windows VPS deployment**.

---

## 1. Sync Agents Business Model ($10 / 30 Days)

Every Copy Trader starts with **0 free Sync Agents** (`0 / 0 Active`). Before connecting an MT5 account, they must purchase a monthly Sync Agent from their Subscription Wallet:

- **Default Price:** `$10 / 30 days` per Sync Agent (configurable anytime by Admin at `/admin/rules` via **Sync Agent Monthly Price ($)**).
- **1 Agent = 1 MT5 Connection:** Each active Sync Agent allows 1 connected MT5 copier account. Disconnecting an account frees that Sync Agent to attach a different MT5 account without paying again.
- **30-Day Billing & Renewal:** Expired Sync Agents drop from the active count until renewed (`POST /api/copier/agents` with `action: "RENEW"`).
- **Key Files:**
  - License model & expiry checks: `models/SyncAgent.ts`
  - Purchase & renew API: `app/api/copier/agents/route.ts`
  - Admin pricing setting: `models/PlatformSettings.ts` & `app/(protected)/admin/rules/page.tsx`
  - Copier UI & modal: `app/(protected)/my-mt5-accounts/page.tsx`, `components/copier/BuySyncAgentModal.tsx`, `components/dashboard/SubscribeDrawer.tsx`
  - Enforcement on MT5 connections: `app/api/copier/accounts/route.ts`, `app/api/copier/connect-mt5/route.ts`, `app/api/subscriptions/route.ts`

---

## 2. Execution Modes: Legacy vs. Fleet

| Feature | Legacy Mode (`EXECUTION_MODE=legacy`) | Dedicated Fleet Mode (`EXECUTION_MODE=fleet`) |
| :--- | :--- | :--- |
| **MT5 Windows Opened** | Always **1** (`terminal64.exe`), rotating logins | **1 dedicated MT5 window per account** (Master + each Copier) |
| **Mirroring Speed** | Sequential (~1.5–3s per account cycle) | Sub-second via `AlphaSync_Master.ex5` + `AlphaSync_Copier.ex5` |
| **Services Needed** | `worker/server.py` (`:8009`) only | Verifier (`:8009`) + Signal Server (`:8010`) + Orchestrator (`:8011`) |
| **RAM Usage** | ~300 MB total | ~250–350 MB **per active MT5 account** |
| **Best For** | Quick single-PC testing | Production on a **Windows Server VPS** (matches $10/mo Sync Agent pricing) |

> **Important Trade Detection Rule:**
> In Fleet mode (`mt5-ea/AlphaSync_Master.mq5`), already-open Master positions at startup are recorded as a baseline. Only **new trades opened after the Master EA connects** are broadcast and mirrored.

---

## 3. Running on Your Windows Laptop

### Option A — Quick Single-MT5 Mode (`EXECUTION_MODE=legacy`)

1. Ensure `worker/.env` has:
   ```env
   MONGODB_URI=<your-mongodb-atlas-uri>
   AES_ENCRYPTION_KEY=<same-key-as-nextjs>
   DATABASE_NAME=alphasync
   MT5_TERMINAL_PATH=C:/Program Files/MetaTrader 5/terminal64.exe
   PORT=8009
   POLL_INTERVAL_SECONDS=1.5
   EXECUTION_MODE=legacy
   WORKER_API_KEY=<same-key-as-nextjs>
   ALLOW_DEMO_MT5=true
   ```
2. Ensure `.env.local` has `EXECUTION_MODE=legacy` and `MT5_WORKER_URL=http://localhost:8009`.
3. Open **2 PowerShell terminals**:
   - **Terminal 1 (Next.js App — `http://localhost:3000`):**
     ```powershell
     cd c:\Users\HomePC\Documents\trading
     npm run dev
     ```
   - **Terminal 2 (MT5 Copier + Verifier — `:8009`):**
     ```powershell
     cd c:\Users\HomePC\Documents\trading\worker
     python -u server.py
     ```

> **Tip:** While running in `legacy` mode, place Master trades using **MT5 Mobile or your broker's Web Terminal**—do not switch accounts inside the desktop MT5 window because `worker_copier.py` rotates logins inside it.

---

### Option B — Dedicated Multi-MT5 Fleet Mode (`EXECUTION_MODE=fleet`)

In Fleet mode on Windows (`FLEET_DRIVER=windows-local`), `fleet/signal-server` automatically runs in-memory (no Redis required) and `fleet/orchestrator` spawns isolated portable MT5 terminals in `fleet/.local-rooms/`.

1. Set `EXECUTION_MODE=fleet` in both `.env.local` and `worker/.env`.
2. Ensure `.env.local` has:
   ```env
   EXECUTION_MODE=fleet
   SIGNAL_SERVER_URL=http://127.0.0.1:8010
   FLEET_ORCHESTRATOR_URL=http://127.0.0.1:8011
   MT5_WORKER_URL=http://localhost:8009
   FLEET_API_KEY=<your-fleet-secret>
   ALLOW_DEMO_MT5=true
   ```
3. Launch all 3 backend services at once using the helper script (`fleet/start-local-windows.ps1`):
   ```powershell
   cd c:\Users\HomePC\Documents\trading
   powershell -ExecutionPolicy Bypass -File fleet\start-local-windows.ps1
   ```
4. Start Next.js in your main terminal (`http://localhost:3000`):
   ```powershell
   npm run dev
   ```

*(Alternatively, run each service manually: `python -u worker/server.py`, `PORT=8010 node fleet/signal-server/src/server.js`, and `PORT=8011 FLEET_DRIVER=windows-local SIGNAL_SERVER_URL=http://127.0.0.1:8010 node fleet/orchestrator/src/server.js`.)*

---

## 4. Connecting Vercel Frontend to Your Laptop (Testing Only)

Account-less Cloudflare Quick Tunnels (`*.trycloudflare.com`) work for testing today, though they expire on sleep/reboot and generate a new URL each time.

### If Using Legacy Mode (1 Tunnel)
1. Start `python -u worker/server.py` (`EXECUTION_MODE=legacy`).
2. Run 1 tunnel:
   ```powershell
   cloudflared.exe tunnel --url http://127.0.0.1:8009
   ```
3. In **Vercel → Settings → Environment Variables**:
   - `EXECUTION_MODE` = `legacy`
   - `MT5_WORKER_URL` = `<tunnel-url-for-8009>`
4. **Redeploy** Vercel.

### If Using Fleet Mode (3 Tunnels)
1. Start all 3 services via `fleet\start-local-windows.ps1`.
2. Open 3 PowerShell tabs:
   ```powershell
   cloudflared.exe tunnel --url http://127.0.0.1:8009
   cloudflared.exe tunnel --url http://127.0.0.1:8010
   cloudflared.exe tunnel --url http://127.0.0.1:8011
   ```
3. In **Vercel → Settings → Environment Variables**:
   - `EXECUTION_MODE` = `fleet`
   - `MT5_WORKER_URL` = `<tunnel-url-for-8009>`
   - `SIGNAL_SERVER_URL` = `<tunnel-url-for-8010>`
   - `FLEET_ORCHESTRATOR_URL` = `<tunnel-url-for-8011>`
4. **Redeploy** Vercel.

*(For a free permanent URL without buying a VPS yet, create a **Named Cloudflare Tunnel** under a Cloudflare-managed domain instead of a Quick Tunnel.)*

---

## 5. Production Deployment on a Windows Server VPS

On a **Windows Server VPS** (`YOUR_VPS_IP`), you get native MetaTrader 5 + Python compatibility and a permanent static IP—no Wine and no expiring tunnels.

### Sizing Guide
Each dedicated MT5 terminal uses ~250–350 MB RAM:
- **8 GB RAM / 4 vCPU:** ~15–20 simultaneous MT5 accounts
- **16 GB RAM / 6–8 vCPU:** ~35–45 simultaneous MT5 accounts
- **32 GB RAM / 8+ vCPU:** ~75–90 simultaneous MT5 accounts

### Windows VPS Setup Steps
1. **Install Prerequisites on the Windows VPS:**
   - [Node.js](https://nodejs.org/) v20+
   - [Python](https://www.python.org/) 3.11+ (`Add python.exe to PATH`)
   - [Git for Windows](https://git-scm.com/)
   - **MetaTrader 5** (`C:\Program Files\MetaTrader 5\terminal64.exe`)
2. **Clone & Install Dependencies:**
   ```powershell
   git clone https://github.com/DamDev1/alpha-testing.git C:\alphasync
   cd C:\alphasync\worker
   pip install -r requirements.txt
   cd C:\alphasync\fleet\signal-server
   npm install --omit=dev
   ```
3. **Configure Secrets:**
   - Create `C:\alphasync\.env.local` and `C:\alphasync\worker\.env` with matching `MONGODB_URI`, `AES_ENCRYPTION_KEY`, `FLEET_API_KEY`, `WORKER_API_KEY`, and `EXECUTION_MODE=fleet` (`ALLOW_DEMO_MT5=false` for real live accounts only).
4. **Open Windows Defender Firewall Ports:**
   Allow inbound **TCP ports `8009`, `8010`, and `8011`** (both in Windows Firewall and in your VPS provider's network firewall).
5. **Run Services 24/7:**
   Use **PM2** (`npm install -g pm2`) or **Windows Task Scheduler** (run whether user is logged on or not) to start:
   - Verifier (`:8009`): `python -u C:\alphasync\worker\server.py`
   - Signal Server (`:8010`): `node C:\alphasync\fleet\signal-server\src\server.js`
   - Windows Orchestrator (`:8011`): `FLEET_DRIVER=windows-local`, `SIGNAL_SERVER_URL=http://127.0.0.1:8010`, `node C:\alphasync\fleet\orchestrator\src\server.js`
6. **Point Vercel Permanently (Environment Variables):**
   - `EXECUTION_MODE` = `fleet`
   - `MT5_WORKER_URL` = `http://<YOUR_VPS_IP>:8009`
   - `SIGNAL_SERVER_URL` = `http://<YOUR_VPS_IP>:8010`
   - `FLEET_ORCHESTRATOR_URL` = `http://<YOUR_VPS_IP>:8011`
   - `FLEET_API_KEY` = `<same-secret-as-vps>`
   - `WORKER_API_KEY` = `<same-secret-as-vps>`
   - `ALLOW_DEMO_MT5` = `false` (for production)
   - **Redeploy** Vercel once.

---

## 6. Pre-Launch Security Checklist

Before opening AlphaSync to real paying users, replace any placeholder dev secrets in **both** Vercel and your VPS with newly generated random keys:
- `JWT_SECRET` (random 64-hex string)
- `AES_ENCRYPTION_KEY` (32-byte / 64-hex secret—must match between Next.js and Worker)
- `FLEET_API_KEY` & `WORKER_API_KEY` (random 64-hex strings)
- `CRON_SECRET` (for `/api/cron/maintenance`)
- `ADMIN_EMAIL` & strong `ADMIN_PASSWORD`
- Live **Flutterwave** keys (`FLUTTERWAVE_PUBLIC_KEY`, `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`)
- `ALLOW_DEMO_MT5=false`
