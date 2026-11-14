# AlphaSync 24/7 MT5 Copier Worker Engine

This directory contains the standalone, high-performance Trade Copier Engine designed to run 24/7 on your **Windows VPS**.

---

## Architecture Overview

```
 [ User Browser ]
       │
       ▼
 [ Vercel: Next.js Frontend & APIs ]
       │
       ▼ (Reads & Writes)
 [ MongoDB Atlas (Cloud Database) ]
       ▲
       │ (Reads Active Subscriptions & Writes Trade Logs)
 [ Windows VPS: AlphaSync Worker ]
       │
       ▼ (Direct Local Sockets)
 [ MetaTrader 5 Terminal ]
```

---

## Quick Setup on Your Windows VPS (10 Minutes)

### Step 1: Install Prerequisites on the Windows VPS
1. **Python 3.10 or 3.11** (Make sure to check *"Add Python to PATH"* during installation).
2. **MetaTrader 5 Terminal** (Installed to `C:\Program Files\MetaTrader 5\terminal64.exe`).

### Step 2: Copy the `worker/` folder to your VPS
1. Copy or git-clone the `worker/` folder onto your VPS (e.g. at `C:\alphasync-worker`).
2. Open the folder and copy `.env.example` to `.env`:
   ```env
   MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/alphasync
   AES_ENCRYPTION_KEY=your_32_character_secret_key_matching_vercel
   MT5_TERMINAL_PATH=C:/Program Files/MetaTrader 5/terminal64.exe
   PORT=8000
   WORKER_API_KEY=choose_any_secret_password_here
   ```

### Step 3: Start the Engine
Double-click `start.bat` OR run via command line:
```bash
pip install -r requirements.txt
python server.py
```

You should see:
```
✅ Trade Copier Daemon background thread launched successfully.
INFO: Uvicorn running on http://0.0.0.0:8000
🚀 [ALPHA SYNC DAEMON] Trade Copying Loop started 24/7.
```

---

## Keep It Running Forever with PM2 (Recommended)

To ensure the worker restarts automatically if the VPS ever reboots:

1. Install Node.js on the VPS, then run:
   ```bash
   npm install -g pm2
   ```
2. Start the worker with PM2:
   ```bash
   pm2 start server.py --name "alphasync-worker" --interpreter python
   pm2 save
   pm2 startup
   ```

---

## Connecting Vercel to Your VPS

In your **Vercel Project Dashboard** &rarr; **Settings** &rarr; **Environment Variables**, add:
1. `MT5_WORKER_URL` = `http://YOUR_VPS_PUBLIC_IP:8000`
2. `WORKER_API_KEY` = (The same secret key you set in `worker/.env`)

Now whenever any trader or copier links an MT5 account on Vercel, the verification runs through your VPS with the real broker terminal in under 2 seconds!

