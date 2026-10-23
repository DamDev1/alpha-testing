# AlphaSync Cloud Trade Copier — Google VPS Worker

This standalone Python package runs continuously on your **Google Cloud Windows VPS** to mirror trades in real time from master traders to subscribed copiers without requiring anyone to install files, EAs, or software.

---

## Architecture Overview

```
Master Trader (Regular MT5)
       │ (Places Trade on Broker)
       ▼
Broker Server (Exness, ICMarkets, etc.)
       ▲
       │ Read-Only Investor Connection (80ms poll)
[ Google Cloud Windows VPS ] ◄── MongoDB Atlas (Active Subscriptions)
       │
       │ Decrypts Copier Master Passwords & Auto-Scales Lots
       ▼
Copier MT5 Accounts (Instant Order Execution via MetaTrader5 Python IPC)
```

---

## 1. Google Cloud Windows VPS Setup (One-Time)

### Step 1: Create or Connect to your Google Cloud Windows VM
1. Go to **Google Cloud Console &rarr; Compute Engine &rarr; VM instances**.
2. Select your Windows Server VM (e.g. `e2-standard-2` or `e2-medium` running Windows Server 2022).
3. Connect using **Chrome Remote Desktop** or **Remote Desktop Protocol (RDP)**.

### Step 2: Install MetaTrader 5 on the VPS
1. Open Edge or Chrome on the VPS and download MT5 from your broker (or [metatrader5.com](https://www.metatrader5.com/)).
2. Install MT5 to default path (`C:\Program Files\MetaTrader 5\terminal64.exe`).
3. In MT5, go to **Tools &rarr; Options &rarr; Expert Advisors**:
   - Check **"Allow algorithmic trading"**.

### Step 3: Install Python 3.10+ on the VPS
1. Download Python for Windows (make sure to check **"Add Python to PATH"** during installation).
2. Open PowerShell or Command Prompt on the VPS and verify:
   ```cmd
   python --version
   pip --version
   ```

---

## 2. Deploying the Worker on the VPS

### Step 1: Copy the `vps_worker` folder to your VPS
You can copy this folder via RDP clipboard or git clone. Place it in `C:\alphasync\vps_worker`.

### Step 2: Install Python Dependencies
In PowerShell or CMD:
```cmd
cd C:\alphasync\vps_worker
pip install -r requirements.txt
```

### Step 3: Configure Environment
Copy `.env.example` to `.env`:
```cmd
copy .env.example .env
```
Ensure `MONGODB_URI` and `AES_ENCRYPTION_KEY` match your AlphaSync web application.

### Step 4: Run the Worker
```cmd
python worker.py
```

You will see:
```text
================================================================
        ALPHASYNC CLOUD TRADE COPIER ENGINE (VPS WORKER)         
================================================================
Status      : ACTIVE
Database    : alphasync
Poll Rate   : 1.5s
Terminal    : C:\Program Files\MetaTrader 5\terminal64.exe
----------------------------------------------------------------
[MT5 OK] Connected to local MT5 Terminal build 5060
[MongoDB OK] Successfully connected to database 'alphasync'
[Worker Ready] Starting multi-master polling loop... Press Ctrl+C to stop.
[Heartbeat 2026-10-22 16:30:00] Strategies Monitored: 1 | Active Copier Subs: 2
```

---

## 3. Running as a Background Windows Service (Auto-Start on Boot)

To ensure the worker restarts automatically if the Google Cloud VPS restarts:

Use **NSSM (Non-Sucking Service Manager)** or Task Scheduler:
1. Download NSSM: `https://nssm.cc/download`
2. Run in admin CMD:
   ```cmd
   nssm install AlphaSyncWorker "C:\Python312\python.exe" "C:\alphasync\vps_worker\worker.py"
   nssm set AlphaSyncWorker AppDirectory "C:\alphasync\vps_worker"
   nssm start AlphaSyncWorker
   ```
Now your trade copier runs 24/7 in the cloud with zero downtime.

---

## 4. Key Security & Risk Features

1. **Zero-Installation for Users**: Master traders only provide their read-only investor password. They cannot lose control of funds.
2. **256-bit AES-GCM Encryption**: All copier master passwords are encrypted in MongoDB and only decrypted in-memory on the VPS for order execution.
3. **Emergency Stop Equity Protection**: If a copier's account equity drops below their configured threshold, the worker immediately liquidates open positions to protect balance.
4. **10% Platform Monetization**: The platform automatically bills copiers via Flutterwave, splits 90% to the master trader, and retains 10% platform revenue.
