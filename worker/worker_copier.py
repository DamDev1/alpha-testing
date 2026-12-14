import time
import sys
import os
import signal
import threading
from datetime import datetime, timezone, timedelta
from pymongo import MongoClient
import MetaTrader5 as mt5
from colorama import init, Fore, Style

import config
import event_bus
import mt5_engine
from crypto_utils import decrypt_password

# Initialize Colorama for clean terminal output
init(autoreset=True)

RUNNING = True
_last_strategy_state = {}
_last_copier_state = {}
_tick_lock = threading.Lock()
_live_copier_baselines = {}
_live_strategy_baselines = {}
_last_tick_copier_emit = {}
_last_tick_strategy_emit = {}
_last_idle_strategy_sync = {}
_last_strategy_metrics_sync = {}

def signal_handler(sig, frame):
    global RUNNING
    print(f"\n{Fore.YELLOW}[Worker] Gracefully shutting down AlphaSync VPS Worker...{Style.RESET_ALL}")
    RUNNING = False
    mt5.shutdown()
    sys.exit(0)

signal.signal(signal.SIGINT, signal_handler)

def print_banner():
    print(f"{Fore.CYAN}================================================================")
    print(f"{Fore.GREEN}        ALPHASYNC CLOUD TRADE COPIER ENGINE (VPS WORKER)         ")
    print(f"{Fore.CYAN}================================================================")
    print(f"{Fore.WHITE}Status      : {Fore.GREEN}ACTIVE")
    print(f"{Fore.WHITE}Database    : {Fore.YELLOW}{config.DATABASE_NAME}")
    print(f"{Fore.WHITE}Poll Rate   : {Fore.YELLOW}{config.POLL_INTERVAL_SECONDS}s")
    print(f"{Fore.WHITE}Terminal    : {Fore.YELLOW}{config.MT5_TERMINAL_PATH or 'Auto-detected terminal64.exe'}")
    print(f"{Fore.CYAN}----------------------------------------------------------------{Style.RESET_ALL}")

def init_mt5(db=None):
    """Initializes MetaTrader 5 on the Windows VPS"""
    std_path = r"C:\Program Files\MetaTrader 5\terminal64.exe"
    path = config.MT5_TERMINAL_PATH if (config.MT5_TERMINAL_PATH and os.path.exists(config.MT5_TERMINAL_PATH)) else (std_path if os.path.exists(std_path) else None)
    
    seed_login = None
    seed_server = None
    seed_pass = None

    if db is not None:
        try:
            strat = db.strategies.find_one({'verifiedStatus': 'VERIFIED'})
            if strat and strat.get('encryptedInvestorPassword') and strat.get('mt5Login'):
                seed_pass = decrypt_password(strat['encryptedInvestorPassword'], strat['iv'], strat['tag'], config.AES_ENCRYPTION_KEY)
                seed_login = int(strat['mt5Login'])
                seed_server = strat['mt5Server']
        except Exception:
            pass

        if not seed_login:
            try:
                sub = db.subscriptions.find_one({'status': 'ACTIVE', 'encryptedPassword': {'$exists': True}})
                if sub and sub.get('encryptedPassword') and sub.get('mt5Login'):
                    seed_pass = decrypt_password(sub['encryptedPassword'], sub['iv'], sub['tag'], config.AES_ENCRYPTION_KEY)
                    seed_login = int(sub['mt5Login'])
                    seed_server = sub['mt5Server']
            except Exception:
                pass

    print(f"{Fore.CYAN}[MT5 Init] Connecting to MetaTrader 5 terminal...{Style.RESET_ALL}")

    while RUNNING:
        try:
            initialized = False
            if seed_login and seed_pass and seed_server and path:
                initialized = mt5.initialize(
                    path=path,
                    server=str(seed_server),
                    login=int(seed_login),
                    password=str(seed_pass),
                    timeout=12000
                )
            if not initialized:
                initialized = mt5.initialize(path=path, timeout=8000) if path else mt5.initialize(timeout=8000)
                
            if initialized:
                version = mt5.version()
                print(f"{Fore.GREEN}[MT5 OK] Connected to local MT5 Terminal build {version[1]}{Style.RESET_ALL}")
                return True
        except Exception:
            pass

        err = mt5.last_error()
        print(f"{Fore.YELLOW}[MT5 Waiting] Waiting for MT5 Terminal to be open... (last status: {err}). Retrying in 5s...{Style.RESET_ALL}")
        time.sleep(5)

    return False

def connect_db():
    """Establishes connection to MongoDB Atlas database"""
    for attempt in range(5):
        try:
            client = MongoClient(config.MONGODB_URI, serverSelectionTimeoutMS=20000)
            client.admin.command('ping')
            db = client[config.DATABASE_NAME]
            print(f"{Fore.GREEN}[MongoDB OK] Successfully connected to database '{config.DATABASE_NAME}'{Style.RESET_ALL}")
            return db
        except Exception as e:
            print(f"{Fore.YELLOW}[MongoDB Retry {attempt+1}/5] Connection failed: {str(e)}. Retrying in 3s...{Style.RESET_ALL}")
            time.sleep(3)
    return None

def login_account(login_id, password, server):
    """Logs into an MT5 account on the local terminal and waits for account hydration"""
    try:
        login_int = int(str(login_id).strip())
    except ValueError:
        return False, f"Invalid login ID: {login_id}"

    return mt5_engine.login_to_mt5(str(server).strip(), login_int, str(password).strip())

def calculate_copier_volume(master_volume, master_balance, copier_balance, mode, multiplier, fixed_lot):
    """Calculates order volume based on copier risk settings"""
    if mode == 'FIXED':
        return max(0.01, float(fixed_lot or 0.05))
    
    # Proportional Auto-Scale
    ratio = (copier_balance / max(1.0, master_balance)) * float(multiplier or 1.0)
    calculated = round(master_volume * ratio, 2)
    # Safe floor and ceiling
    return max(0.01, min(calculated, 20.0))

def get_symbol_filling_mode(symbol):
    """Determines the correct MT5 filling mode supported by broker for this symbol"""
    mt5.symbol_select(symbol, True)
    info = mt5.symbol_info(symbol)
    if not info:
        return mt5.ORDER_FILLING_FOK
    filling = info.filling_mode
    if filling & 1:
        return mt5.ORDER_FILLING_FOK
    elif filling & 2:
        return mt5.ORDER_FILLING_IOC
    else:
        return mt5.ORDER_FILLING_RETURN

def get_strategy_magic(strategy_id):
    """Generates a deterministic 7-digit integer magic number from strategy ID"""
    try:
        import hashlib
        h = int(hashlib.md5(str(strategy_id).encode()).hexdigest()[:6], 16)
        return 9000000 + (h % 999999)
    except Exception:
        return 999111

def _build_tick_baseline_positions(positions, copier_login=None, trader_name='Master Trader'):
    baseline_list = []
    if not positions:
        return baseline_list
    for p in positions:
        is_buy = (p.type == 0)
        is_async = bool(p.comment and ("ASYNC_" in p.comment or "AS_" in p.comment))
        usd_per_price = mt5_engine.compute_signed_usd_per_price(
            str(p.symbol), is_buy, float(p.volume), float(p.price_open), float(p.price_current)
        )
        baseline_list.append({
            "id": str(p.ticket),
            "ticket": int(p.ticket),
            "copierLogin": str(copier_login) if copier_login is not None else "",
            "symbol": str(p.symbol),
            "type": "BUY" if is_buy else "SELL",
            "lots": float(p.volume),
            "openPrice": float(p.price_open),
            "snapCurrentPrice": float(p.price_current),
            "snapFloatingProfit": round(float(p.profit), 2),
            "usdPerPrice": usd_per_price,
            "isAlphaSync": is_async,
            "source": "ALPHASYNC" if is_async else "MANUAL",
            "traderName": trader_name if is_async else "Personal Manual Trade",
            "openTime": datetime.fromtimestamp(p.time).strftime("%Y-%m-%d %H:%M:%S") if p.time else "",
        })
    return baseline_list

def _update_copier_tick_baseline(strategy_id, copier_user_id, copier_login, trader_name, copier_account, copier_positions):
    bal_rounded = round(float(copier_account.balance), 2)
    eq_rounded = round(float(copier_account.equity), 2)
    b_positions = _build_tick_baseline_positions(copier_positions, copier_login=copier_login, trader_name=trader_name)
    sum_pos_profit = sum(p["snapFloatingProfit"] for p in b_positions)
    other_floating = round(eq_rounded - bal_rounded - sum_pos_profit, 2)
    with _tick_lock:
        _live_copier_baselines[str(copier_login)] = {
            "strategyId": str(strategy_id),
            "copierUserId": str(copier_user_id),
            "copierLogin": str(copier_login),
            "balance": bal_rounded,
            "otherFloating": other_floating,
            "positions": b_positions,
        }
        _last_tick_copier_emit[str(copier_login)] = (
            eq_rounded,
            tuple((p["snapCurrentPrice"], p["snapFloatingProfit"]) for p in b_positions),
        )

def _persist_and_broadcast_copier_snapshot(db, strategy_id, copier_user_id, copier_login, trader_name, copier_account, copier_positions):
    """Persists copier_snapshots + copier_accounts, updates 250ms tick baseline, and emits SSE copier_updated."""
    if not copier_user_id:
        return
    try:
        pos_docs = []
        if copier_positions:
            for cp in copier_positions:
                is_async = bool(cp.comment and ("ASYNC_" in cp.comment or "AS_" in cp.comment))
                pos_docs.append({
                    "ticket": int(cp.ticket),
                    "symbol": str(cp.symbol),
                    "type": "BUY" if cp.type == 0 else "SELL",
                    "lots": float(cp.volume),
                    "openPrice": float(cp.price_open),
                    "currentPrice": float(cp.price_current),
                    "floatingProfit": round(float(cp.profit), 2),
                    "isAlphaSync": is_async,
                    "comment": str(cp.comment or ''),
                    "magic": int(cp.magic),
                    "openTime": datetime.fromtimestamp(cp.time) if cp.time else datetime.now(),
                })

        bal_rounded = round(float(copier_account.balance), 2)
        eq_rounded = round(float(copier_account.equity), 2)
        db.copier_snapshots.update_one(
            {"copierUserId": copier_user_id, "copierLogin": str(copier_login)},
            {
                "$set": {
                    "copierUserId": copier_user_id,
                    "copierLogin": str(copier_login),
                    "positions": pos_docs,
                    "balance": bal_rounded,
                    "equity": eq_rounded,
                    "marginFree": round(float(copier_account.margin_free), 2),
                    "margin": round(float(copier_account.margin), 2),
                    "currency": str(copier_account.currency),
                    "updatedAt": datetime.now(),
                }
            },
            upsert=True
        )
        db.copieraccounts.update_one(
            {"userId": copier_user_id, "login": str(copier_login)},
            {
                "$set": {
                    "balance": bal_rounded,
                    "equity": eq_rounded,
                    "marginFree": round(float(copier_account.margin_free), 2),
                    "margin": round(float(copier_account.margin), 2),
                    "currency": str(copier_account.currency),
                    "leverage": int(copier_account.leverage),
                    "status": "ONLINE",
                    "lastSyncTime": datetime.now(),
                }
            }
        )
        _update_copier_tick_baseline(
            strategy_id, copier_user_id, copier_login, trader_name, copier_account, copier_positions
        )
        prev_state = _last_copier_state.get(str(copier_login))
        full_state = (
            bal_rounded,
            eq_rounded,
            len(pos_docs),
            tuple(round(p["floatingProfit"], 2) for p in pos_docs),
        )
        core_changed = prev_state is None or prev_state[0] != bal_rounded or prev_state[2] != len(pos_docs)
        if prev_state != full_state:
            _last_copier_state[str(copier_login)] = full_state
            sse_positions = [
                {
                    "id": str(p["ticket"]),
                    "ticket": p["ticket"],
                    "copierLogin": str(copier_login),
                    "symbol": p["symbol"],
                    "type": p["type"],
                    "lots": p["lots"],
                    "openPrice": p["openPrice"],
                    "currentPrice": p["currentPrice"],
                    "floatingProfit": p["floatingProfit"],
                    "isAlphaSync": p["isAlphaSync"],
                    "source": "ALPHASYNC" if p["isAlphaSync"] else "MANUAL",
                    "traderName": trader_name if p["isAlphaSync"] else "Personal Manual Trade",
                    "openTime": p["openTime"].strftime("%Y-%m-%d %H:%M:%S") if p.get("openTime") else "",
                }
                for p in pos_docs
            ]
            event_bus.broadcast("copier_updated", {
                "strategyId": str(strategy_id),
                "copierUserId": str(copier_user_id),
                "copierLogin": str(copier_login),
                "balance": bal_rounded,
                "equity": eq_rounded,
                "balanceChanged": core_changed,
                "positions": sse_positions,
            })
    except Exception:
        pass

def _update_strategy_tick_baseline(strategy_id, master_login, master_account, master_positions):
    bal_rounded = round(float(master_account.balance), 2)
    eq_rounded = round(float(master_account.equity), 2)
    b_positions = _build_tick_baseline_positions(master_positions)
    sum_pos_profit = sum(p["snapFloatingProfit"] for p in b_positions)
    other_floating = round(eq_rounded - bal_rounded - sum_pos_profit, 2)
    with _tick_lock:
        _live_strategy_baselines[str(strategy_id)] = {
            "strategyId": str(strategy_id),
            "mt5Login": str(master_login),
            "balance": bal_rounded,
            "otherFloating": other_floating,
            "positions": b_positions,
        }
        _last_tick_strategy_emit[str(strategy_id)] = eq_rounded

def run_tick_engine():
    """
    Lightweight 250ms live price tick engine for single-terminal setups.
    Reads current symbol ticks when MT5_LOCK is free and calculates live floating P/L + equity
    in real time between full account-rotation syncs.
    """
    while RUNNING:
        try:
            with _tick_lock:
                symbols = set()
                for base in _live_copier_baselines.values():
                    for p in base.get("positions", []):
                        symbols.add(p["symbol"])
                for sbase in _live_strategy_baselines.values():
                    for p in sbase.get("positions", []):
                        symbols.add(p["symbol"])

            if not symbols:
                time.sleep(0.25)
                continue

            if not mt5_engine.MT5_LOCK.acquire(blocking=False):
                time.sleep(0.15)
                continue

            ticks = {}
            try:
                for sym in symbols:
                    t = mt5.symbol_info_tick(sym)
                    if t is not None and (t.bid > 0 or t.ask > 0):
                        ticks[sym] = t
            finally:
                mt5_engine.MT5_LOCK.release()

            if not ticks:
                time.sleep(0.25)
                continue

            pending_events = []
            with _tick_lock:
                for c_login, base in list(_live_copier_baselines.items()):
                    b_pos = base.get("positions", [])
                    if not b_pos:
                        continue
                    sse_positions = []
                    total_pos_profit = 0.0
                    for bp in b_pos:
                        t = ticks.get(bp["symbol"])
                        usd_per_px = bp.get("usdPerPrice")
                        if t is not None and usd_per_px is not None:
                            live_px = float(t.bid if bp["type"] == "BUY" else t.ask)
                            if live_px <= 0:
                                live_px = bp["snapCurrentPrice"]
                            live_profit = round(
                                bp["snapFloatingProfit"] + (live_px - bp["snapCurrentPrice"]) * usd_per_px,
                                2,
                            )
                        else:
                            live_px = bp["snapCurrentPrice"]
                            live_profit = bp["snapFloatingProfit"]

                        total_pos_profit += live_profit
                        sse_positions.append({
                            "id": bp["id"],
                            "ticket": bp["ticket"],
                            "copierLogin": bp["copierLogin"],
                            "symbol": bp["symbol"],
                            "type": bp["type"],
                            "lots": bp["lots"],
                            "openPrice": bp["openPrice"],
                            "currentPrice": live_px,
                            "floatingProfit": live_profit,
                            "isAlphaSync": bp["isAlphaSync"],
                            "source": bp["source"],
                            "traderName": bp["traderName"],
                            "openTime": bp["openTime"],
                        })

                    live_eq = round(base["balance"] + base["otherFloating"] + total_pos_profit, 2)
                    tick_sig = (
                        live_eq,
                        tuple((sp["currentPrice"], sp["floatingProfit"]) for sp in sse_positions),
                    )
                    if _last_tick_copier_emit.get(c_login) != tick_sig:
                        _last_tick_copier_emit[c_login] = tick_sig
                        _last_copier_state[c_login] = (
                            base["balance"],
                            live_eq,
                            len(sse_positions),
                            tuple(sp["floatingProfit"] for sp in sse_positions),
                        )
                        pending_events.append(("copier_updated", {
                            "strategyId": base["strategyId"],
                            "copierUserId": base["copierUserId"],
                            "copierLogin": c_login,
                            "balance": base["balance"],
                            "equity": live_eq,
                            "balanceChanged": False,
                            "positions": sse_positions,
                        }))

                for strat_id, sbase in list(_live_strategy_baselines.items()):
                    s_pos = sbase.get("positions", [])
                    if not s_pos:
                        continue
                    total_s_profit = 0.0
                    for bp in s_pos:
                        t = ticks.get(bp["symbol"])
                        usd_per_px = bp.get("usdPerPrice")
                        if t is not None and usd_per_px is not None:
                            live_px = float(t.bid if bp["type"] == "BUY" else t.ask)
                            if live_px <= 0:
                                live_px = bp["snapCurrentPrice"]
                            live_profit = round(
                                bp["snapFloatingProfit"] + (live_px - bp["snapCurrentPrice"]) * usd_per_px,
                                2,
                            )
                        else:
                            live_profit = bp["snapFloatingProfit"]
                        total_s_profit += live_profit
                    live_s_eq = round(sbase["balance"] + sbase["otherFloating"] + total_s_profit, 2)
                    if _last_tick_strategy_emit.get(strat_id) != live_s_eq:
                        _last_tick_strategy_emit[strat_id] = live_s_eq
                        pending_events.append(("strategy_updated", {
                            "strategyId": strat_id,
                            "mt5Login": sbase["mt5Login"],
                            "equity": live_s_eq,
                        }))

            for evt_type, payload in pending_events:
                event_bus.broadcast(evt_type, payload)

            time.sleep(0.25)
        except Exception:
            time.sleep(0.5)

def _get_verification_rules(db):
    """Loads probation/auto-approve rules from global PlatformSettings with safe defaults."""
    try:
        doc = db.platformsettings.find_one({'key': 'GLOBAL'}) or {}
    except Exception:
        doc = {}
    return {
        'min_trades': int(doc.get('minProbationTrades') or 3),
        'min_gain_pct': float(doc.get('minProbationGainPercent') or 10.0),
        'auto_approve_hours': float(doc.get('autoApproveAfterHours') or 24.0),
        'max_dd_pct': float(doc.get('maxAllowedDrawdownPercent') or 30.0),
    }


def _notify_trader_in_db(db, user_id, title, message, trader_name, notif_type='VERIFICATION_APPROVED'):
    if not user_id:
        return
    try:
        db.users.update_one(
            {'_id': user_id},
            {
                '$push': {
                    'notifications': {
                        '$each': [{
                            'title': title,
                            'message': message,
                            'traderName': trader_name,
                            'type': notif_type,
                            'read': False,
                            'createdAt': datetime.now(timezone.utc),
                        }],
                        '$slice': -50,
                    }
                }
            }
        )
    except Exception:
        pass


def sync_trades_for_strategy(strategy, db, master_audit_cache=None):
    """Synchronizes strategy metrics/probation and mirrors open master positions to active copiers."""
    strategy_id = strategy['_id']
    trader_name = strategy.get('traderName', 'Master')
    master_login = strategy.get('mt5Login')
    master_server = strategy.get('mt5Server')

    if not master_login or not master_server:
        return

    # Auto-publish strategies whose 24h Admin review window has elapsed
    now_utc = datetime.now(timezone.utc)
    if (
        strategy.get('verifiedStatus') == 'PENDING_REVIEW'
        and strategy.get('probationStatus') == 'PASSED_WAITING_ADMIN'
        and strategy.get('autoApproveAt') is not None
    ):
        auto_dt = strategy['autoApproveAt']
        if isinstance(auto_dt, datetime) and auto_dt.tzinfo is None:
            auto_dt = auto_dt.replace(tzinfo=timezone.utc)
        if isinstance(auto_dt, datetime) and now_utc >= auto_dt:
            db.strategies.update_one(
                {'_id': strategy_id, 'verifiedStatus': 'PENDING_REVIEW'},
                {
                    '$set': {
                        'verifiedStatus': 'VERIFIED',
                        'isPublic': True,
                        'probationStatus': 'VERIFIED',
                        'verifiedAt': now_utc,
                        'updatedAt': datetime.now(),
                    }
                }
            )
            _notify_trader_in_db(
                db,
                strategy.get('userId'),
                '✅ Strategy Verified & Published!',
                f'Your strategy "{strategy.get("strategyTitle", "Master")}" passed live verification and is now published on the Marketplace.',
                trader_name,
                'VERIFICATION_APPROVED',
            )
            strategy['verifiedStatus'] = 'VERIFIED'
            strategy['isPublic'] = True
            strategy['probationStatus'] = 'VERIFIED'

    # Find all non-expired active subscriptions for this strategy
    subs = list(db.subscriptions.find({
        'strategyId': strategy_id,
        'status': 'ACTIVE',
        '$or': [
            {'expiryDate': {'$exists': False}},
            {'expiryDate': None},
            {'expiryDate': {'$gt': now_utc}},
        ],
    }))

    # Deduplicate subscriptions by copier login
    seen_logins = set()
    unique_subs = []
    for s in subs:
        l = s.get('mt5Login')
        if l and l != 'Pending MT5 setup' and l not in seen_logins:
            seen_logins.add(l)
            unique_subs.append(s)

    # Decrypt master investor password
    master_pass = None
    if strategy.get('encryptedInvestorPassword') and strategy.get('iv') and strategy.get('tag'):
        try:
            master_pass = decrypt_password(
                strategy['encryptedInvestorPassword'],
                strategy['iv'],
                strategy['tag'],
                config.AES_ENCRYPTION_KEY
            )
        except Exception as e:
            print(f"{Fore.RED}[Master Decrypt Error] Strategy {strategy_id}: {e}{Style.RESET_ALL}")
            return

    if not master_pass:
        return

    try:
        master_login_int = int(str(master_login).strip())
    except ValueError:
        return

    with mt5_engine.MT5_LOCK:
        m_ok, m_err = login_account(master_login_int, master_pass, master_server)
        if not m_ok:
            print(f"{Fore.YELLOW}[Master Login Warn] {trader_name} (#{master_login}): {m_err}{Style.RESET_ALL}")
            return

        master_account = mt5.account_info()
        if not master_account or master_account.login != master_login_int or not mt5_engine._is_account_hydrated(master_account):
            return

        master_balance = master_account.balance
        master_equity = master_account.equity

        # Fetch currently open master positions immediately (no 90-day audit blocking close/open!)
        master_positions = mt5.positions_get()
        if master_positions is None:
            err = mt5.last_error()
            print(f"{Fore.YELLOW}[Master Position Error] Failed to read master #{master_login} positions: {err}. Skipping to avoid false closes.{Style.RESET_ALL}")
            return

        _update_strategy_tick_baseline(strategy_id, master_login, master_account, master_positions)

        # Periodically sync strategy performance/probation metrics (every 15s; never blocks hot copier path)
        sid_str = str(strategy_id)
        now_ts = time.time()
        should_sync_metrics = (now_ts - _last_strategy_metrics_sync.get(sid_str, 0.0)) >= 15.0
        if should_sync_metrics:
            _last_strategy_metrics_sync[sid_str] = now_ts
            try:
                bal_rounded = round(float(master_balance), 2)
                eq_rounded = round(float(master_equity), 2)
                prob_status = strategy.get('probationStatus') or ('VERIFIED' if strategy.get('verifiedStatus') == 'VERIFIED' else 'OWNERSHIP_PENDING')

                update_fields = {
                    'balance': bal_rounded,
                    'equity': eq_rounded,
                    'updatedAt': datetime.now(),
                }

                # Track deals strictly from when trader verified ownership (ignoring pre-join history & deposits)
                if strategy.get('ownershipVerified') and prob_status in ('MONITORING', 'PASSED_WAITING_ADMIN', 'VERIFIED'):
                    baseline_bal = float(strategy.get('probationBaselineBalance') or strategy.get('initialBalance') or bal_rounded or 1.0)
                    started_at = strategy.get('probationStartedAt') or strategy.get('ownershipVerifiedAt') or strategy.get('createdAt') or now_utc
                    since_unix = int((started_at.replace(tzinfo=timezone.utc) if isinstance(started_at, datetime) and started_at.tzinfo is None else started_at).timestamp()) if isinstance(started_at, datetime) else int(time.time())
                    # Use stored broker start timestamp if captured on challenge verify
                    if strategy.get('ownershipChallenge') and strategy['ownershipChallenge'].get('brokerChallengeTime'):
                        since_unix = int(strategy['ownershipChallenge']['brokerChallengeTime'])

                    deal_stats = mt5_engine.audit_deals_since_locked(master_login_int, since_unix, baseline_bal)
                    if deal_stats and deal_stats.get('success'):
                        closed_count = int(deal_stats['closedTradesCount'])
                        net_profit = float(deal_stats['netProfit'])
                        gain_pct = float(deal_stats['gainPercent'])
                        win_rate = float(deal_stats['winRatePercent'])
                        dd_pct = float(deal_stats['drawdownPercent'])

                        update_fields.update({
                            'totalTrades': closed_count,
                            'winRatePercent': win_rate,
                            'gainPercent': gain_pct,
                            'drawdownPercent': dd_pct,
                            'probationTradesCount': closed_count,
                            'probationNetProfit': net_profit,
                            'probationGainPercent': gain_pct,
                            'lastTrade': deal_stats.get('lastTrade'),
                            'recentTrades': deal_stats.get('recentTrades', []),
                        })

                        if strategy.get('verifiedStatus') == 'PENDING_REVIEW' and prob_status == 'MONITORING':
                            rules = _get_verification_rules(db)
                            if closed_count >= rules['min_trades'] and gain_pct > rules['min_gain_pct']:
                                auto_approve_at = now_utc + timedelta(hours=rules['auto_approve_hours'])
                                update_fields.update({
                                    'probationStatus': 'PASSED_WAITING_ADMIN',
                                    'probationPassedAt': now_utc,
                                    'autoApproveAt': auto_approve_at,
                                })
                                _notify_trader_in_db(
                                    db,
                                    strategy.get('userId'),
                                    '🎯 Live Verification Milestone Reached!',
                                    f'"{strategy.get("strategyTitle", "Master")}" achieved +{gain_pct:.1f}% across {closed_count} live trades and is now in final verification review.',
                                    trader_name,
                                    'TRADE_CLOSE',
                                )

                db.strategies.update_one({'_id': strategy_id}, {'$set': update_fields})
                strat_state = (
                    bal_rounded,
                    eq_rounded,
                    update_fields.get('totalTrades', strategy.get('totalTrades', 0)),
                    (update_fields.get('lastTrade') or {}).get('id'),
                )
                if _last_strategy_state.get(sid_str) != strat_state:
                    _last_strategy_state[sid_str] = strat_state
                    event_bus.broadcast("strategy_updated", {
                        "strategyId": sid_str,
                        "mt5Login": str(master_login),
                        "balance": bal_rounded,
                        "equity": eq_rounded,
                        "gainPercent": update_fields.get('gainPercent', strategy.get('gainPercent', 0)),
                        "drawdownPercent": update_fields.get('drawdownPercent', strategy.get('drawdownPercent', 0)),
                        "winRatePercent": update_fields.get('winRatePercent', strategy.get('winRatePercent', 0)),
                        "totalTrades": update_fields.get('totalTrades', strategy.get('totalTrades', 0)),
                        "lastTrade": update_fields.get('lastTrade', strategy.get('lastTrade')),
                        "recentTrades": update_fields.get('recentTrades', strategy.get('recentTrades', [])),
                    })
            except Exception as strat_err:
                print(f"{Fore.YELLOW}[Strategy Sync Warn] Failed to update strategy {strategy_id}: {strat_err}{Style.RESET_ALL}")

        if strategy.get('verifiedStatus') != 'VERIFIED' or not unique_subs:
            return

        master_positions_map = {p.ticket: p for p in master_positions}

        # Process each active subscriber
        for sub in unique_subs:
            copier_login = sub.get('mt5Login')
            copier_server = sub.get('mt5Server')

            if not copier_login or copier_login == 'Pending MT5 setup':
                continue

            if not sub.get('encryptedPassword') or not sub.get('iv') or not sub.get('tag'):
                continue

            try:
                copier_pass = decrypt_password(
                    sub['encryptedPassword'],
                    sub['iv'],
                    sub['tag'],
                    config.AES_ENCRYPTION_KEY
                )
            except Exception as e:
                print(f"{Fore.RED}[Copier Decrypt Error] Sub {sub['_id']}: {e}{Style.RESET_ALL}")
                continue

            # Switch to Copier Account
            c_ok, c_err = login_account(copier_login, copier_pass, copier_server)
            if not c_ok:
                print(f"{Fore.YELLOW}[Copier Login Warn] {c_err}{Style.RESET_ALL}")
                continue

            try:
                copier_login_int = int(str(copier_login).strip())
            except ValueError:
                continue

            copier_account = mt5.account_info()
            if not copier_account or copier_account.login != copier_login_int or not mt5_engine._is_account_hydrated(copier_account):
                print(f"{Fore.YELLOW}[Copier Sync Guard] Skipping #{copier_login} — account_info did not match/hydrate (got login={getattr(copier_account, 'login', None)}, eq={getattr(copier_account, 'equity', None)}){Style.RESET_ALL}")
                continue

            copier_user_id = sub.get('copierUserId')

            # 1. Emergency Stop Equity Floor Check (with zero-equity hydration guard)
            stop_equity = sub.get('emergencyStopEquity')
            if stop_equity and float(copier_account.equity) < float(stop_equity):
                c_open = mt5.positions_get()
                if float(copier_account.equity) <= 0.0 and float(copier_account.balance) > 0.0 and (not c_open):
                    print(f"{Fore.YELLOW}[Emergency Stop Guard] Ignoring transient $0.0 equity on #{copier_login} (balance=${copier_account.balance}, 0 open positions){Style.RESET_ALL}")
                    continue
                print(f"{Fore.RED}[EMERGENCY STOP TRIGGERED] Account #{copier_login} equity (${copier_account.equity}) fell below safety floor (${stop_equity})! Closing positions...{Style.RESET_ALL}")
                if c_open:
                    for pos in c_open:
                        close_request = {
                            "action": mt5.TRADE_ACTION_DEAL,
                            "position": pos.ticket,
                            "symbol": pos.symbol,
                            "volume": pos.volume,
                            "type": mt5.ORDER_TYPE_SELL if pos.type == 0 else mt5.ORDER_TYPE_BUY,
                            "price": mt5.symbol_info_tick(pos.symbol).bid if pos.type == 0 else mt5.symbol_info_tick(pos.symbol).ask,
                            "deviation": 20,
                            "magic": 999111,
                            "comment": "EMERGENCY_STOP",
                            "type_time": mt5.ORDER_TIME_GTC,
                            "type_filling": get_symbol_filling_mode(pos.symbol),
                        }
                        mt5.order_send(close_request)
                continue

            # Get copier open positions with connection guard
            copier_positions = mt5.positions_get()
            if copier_positions is None:
                err = mt5.last_error()
                print(f"{Fore.YELLOW}[Copier Position Error] Failed to read #{copier_login} positions: {err}. Skipping sub.{Style.RESET_ALL}")
                continue

            orders_mutated = False
            strat_magic = get_strategy_magic(strategy_id)
            strat_tag = str(strategy_id)[-4:]

            # Query open tradelogs for THIS specific strategy, copier user, and subscription/MT5 login
            strategy_open_logs = list(db.tradelogs.find({
                "strategyId": strategy_id,
                "copierUserId": copier_user_id,
                "status": 'OPEN',
                "$or": [
                    {"subscriptionId": sub.get('_id')},
                    {"subscriptionId": {"$exists": False}},
                ],
            }))

            copier_live_positions_by_ticket = {p.ticket: p for p in copier_positions} if copier_positions else {}

            copied_master_tickets = set()
            strategy_copier_pos_by_master_ticket = {}

            # 1. Match from live database logs for this strategy
            for log in strategy_open_logs:
                m_t = log.get('masterTicket')
                c_t = log.get('copierTicket')
                if m_t and c_t and c_t in copier_live_positions_by_ticket:
                    copied_master_tickets.add(int(m_t))
                    strategy_copier_pos_by_master_ticket[int(m_t)] = copier_live_positions_by_ticket[c_t]

            # 2. Match from position comments & magic numbers (for unlogged live positions or recovery)
            if copier_positions:
                for c_pos in copier_positions:
                    is_our_strategy = False
                    m_ticket = None

                    # Check unique strategy magic number
                    if c_pos.magic == strat_magic:
                        is_our_strategy = True

                    # Check comment tag (e.g. AS_c63b_527438097)
                    if c_pos.comment:
                        if f"AS_{strat_tag}_" in c_pos.comment:
                            is_our_strategy = True
                            try:
                                import re
                                m_match = re.search(r'\d+', c_pos.comment.split(f"AS_{strat_tag}_")[1])
                                if m_match:
                                    m_ticket = int(m_match.group(0))
                            except Exception:
                                pass
                        elif "ASYNC_" in c_pos.comment:
                            # Legacy format: only claim if this ticket is in master positions or strategy logs
                            try:
                                import re
                                m_match = re.search(r'\d+', c_pos.comment.split("ASYNC_")[1])
                                if m_match:
                                    cand_m_ticket = int(m_match.group(0))
                                    if cand_m_ticket in {l.get('masterTicket') for l in strategy_open_logs} or cand_m_ticket in master_positions_map:
                                        is_our_strategy = True
                                        m_ticket = cand_m_ticket
                            except Exception:
                                pass

                    if is_our_strategy and m_ticket:
                        copied_master_tickets.add(m_ticket)
                        strategy_copier_pos_by_master_ticket[m_ticket] = c_pos

            # 2. Check for Master Closes -> Close matching copier positions ONLY for this strategy
            for m_ticket, c_pos in strategy_copier_pos_by_master_ticket.items():
                if m_ticket not in master_positions_map:
                    # Master position has closed for THIS strategy! Close copier position
                    tick = mt5.symbol_info_tick(c_pos.symbol)
                    if tick:
                        close_type = mt5.ORDER_TYPE_SELL if c_pos.type == 0 else mt5.ORDER_TYPE_BUY
                        close_price = tick.bid if close_type == mt5.ORDER_TYPE_SELL else tick.ask
                        close_request = {
                            "action": mt5.TRADE_ACTION_DEAL,
                            "position": c_pos.ticket,
                            "symbol": c_pos.symbol,
                            "volume": c_pos.volume,
                            "type": close_type,
                            "price": close_price,
                            "deviation": 20,
                            "magic": strat_magic,
                            "comment": f"CL_{strat_tag}_{m_ticket}",
                            "type_time": mt5.ORDER_TIME_GTC,
                            "type_filling": get_symbol_filling_mode(c_pos.symbol),
                        }
                        res = mt5.order_send(close_request)
                        if not res or res.retcode != mt5.TRADE_RETCODE_DONE:
                            time.sleep(0.3)
                            tick = mt5.symbol_info_tick(c_pos.symbol)
                            if tick:
                                close_request["price"] = tick.bid if close_type == mt5.ORDER_TYPE_SELL else tick.ask
                                res = mt5.order_send(close_request)

                        if res and res.retcode == mt5.TRADE_RETCODE_DONE:
                            orders_mutated = True
                            print(f"{Fore.MAGENTA}[Copier Closed] Strategy {trader_name} (#{strategy_id}) Master #{m_ticket} closed -> Copier #{c_pos.ticket} ({c_pos.symbol}) closed successfully.{Style.RESET_ALL}")
                            time.sleep(0.3)
                            deals = mt5.history_deals_get(position=c_pos.ticket)
                            real_close_price = getattr(res, 'price', close_price)
                            real_profit = 0.0
                            if deals:
                                for d in deals:
                                    if d.entry == 1:
                                        real_close_price = d.price
                                        real_profit = d.profit
                                        break
                            try:
                                db.tradelogs.update_one(
                                    {
                                        "masterTicket": int(m_ticket), 
                                        "strategyId": strategy_id, 
                                        "copierUserId": sub.get('copierUserId'), 
                                        "status": 'OPEN'
                                    },
                                    {"$set": {
                                        "status": 'CLOSED',
                                        "openPrice": float(c_pos.price_open),
                                        "closePrice": float(real_close_price),
                                        "profit": round(float(real_profit), 2),
                                        "realizedProfit": round(float(real_profit), 2),
                                        "closeTime": datetime.now(),
                                        "updatedAt": datetime.now()
                                    }}
                                )
                            except Exception as log_err:
                                pass
                            event_bus.broadcast("trade_event", {
                                "action": "CLOSED",
                                "strategyId": str(strategy_id),
                                "traderName": trader_name,
                                "copierUserId": str(sub.get('copierUserId') or ''),
                                "copierLogin": str(copier_login),
                                "symbol": str(c_pos.symbol),
                                "type": "BUY" if c_pos.type == 0 else "SELL",
                                "lots": float(c_pos.volume),
                            })

            # 2.5. Reconcile any open DB logs for THIS strategy that closed on broker (e.g. via TP, SL, or manual close)
            try:
                copier_live_tickets = {p.ticket for p in copier_positions} if copier_positions else set()
                open_db_logs = list(db.tradelogs.find({
                    "strategyId": strategy_id,
                    "copierUserId": sub.get('copierUserId'),
                    "status": 'OPEN'
                }))
                for o_log in open_db_logs:
                    c_t = o_log.get('copierTicket')
                    if c_t and c_t not in copier_live_tickets:
                        deals = mt5.history_deals_get(position=c_t)
                        if deals:
                            close_deal = next((d for d in deals if d.entry == 1), None)
                            open_deal = next((d for d in deals if d.entry == 0), None)
                            if close_deal:
                                up_fields = {
                                    "status": 'CLOSED',
                                    "closePrice": float(close_deal.price),
                                    "profit": round(float(close_deal.profit), 2),
                                    "realizedProfit": round(float(close_deal.profit), 2),
                                    "closeTime": datetime.fromtimestamp(close_deal.time) if close_deal.time else datetime.now(),
                                    "updatedAt": datetime.now()
                                }
                                if open_deal and (not o_log.get('openPrice') or o_log.get('openPrice') == 0):
                                    up_fields["openPrice"] = float(open_deal.price)
                                db.tradelogs.update_one({"_id": o_log['_id']}, {"$set": up_fields})
                                print(f"{Fore.CYAN}[Trade Reconciled] Position #{c_t} closed on broker -> Synced profit: ${close_deal.profit:.2f}, closePrice: {close_deal.price}{Style.RESET_ALL}")
                                event_bus.broadcast("trade_event", {
                                    "action": "CLOSED",
                                    "strategyId": str(strategy_id),
                                    "traderName": trader_name,
                                    "copierUserId": str(sub.get('copierUserId') or ''),
                                    "copierLogin": str(copier_login),
                                    "symbol": str(o_log.get('symbol') or ''),
                                    "type": str(o_log.get('type') or 'BUY'),
                                    "lots": float(o_log.get('lots') or 0),
                                })
            except Exception:
                pass

            # 3. Check for New Master Positions -> Mirror to copier
            max_trades = sub.get('maxOpenTrades', 5)
            current_copier_trades = len(copier_positions) if copier_positions else 0

            for m_ticket, m_pos in master_positions_map.items():
                if m_ticket not in copied_master_tickets:
                    if current_copier_trades >= max_trades:
                        print(f"{Fore.YELLOW}[Copier Max Trades] Account #{copier_login} reached max trades ({max_trades}). Skipping ticket #{m_ticket}.{Style.RESET_ALL}")
                        continue

                    # Calculate lot size
                    lot = calculate_copier_volume(
                        master_volume=m_pos.volume,
                        master_balance=master_balance,
                        copier_balance=copier_account.balance,
                        mode=sub.get('lotSizingMode', 'PROPORTIONAL'),
                        multiplier=sub.get('lotMultiplier', 1.0),
                        fixed_lot=sub.get('lotSize', 0.05)
                    )

                    tick = mt5.symbol_info_tick(m_pos.symbol)
                    if not tick:
                        # Select symbol in Market Watch if not visible
                        mt5.symbol_select(m_pos.symbol, True)
                        tick = mt5.symbol_info_tick(m_pos.symbol)

                    if tick:
                        order_type = mt5.ORDER_TYPE_BUY if m_pos.type == 0 else mt5.ORDER_TYPE_SELL
                        price = tick.ask if order_type == mt5.ORDER_TYPE_BUY else tick.bid

                        order_request = {
                            "action": mt5.TRADE_ACTION_DEAL,
                            "symbol": m_pos.symbol,
                            "volume": float(lot),
                            "type": order_type,
                            "price": price,
                            "sl": float(m_pos.sl) if m_pos.sl else 0.0,
                            "tp": float(m_pos.tp) if m_pos.tp else 0.0,
                            "deviation": 20,
                            "magic": strat_magic,
                            "comment": f"AS_{strat_tag}_{m_ticket}",
                            "type_time": mt5.ORDER_TIME_GTC,
                            "type_filling": get_symbol_filling_mode(m_pos.symbol),
                        }

                        res = mt5.order_send(order_request)
                        if not res or res.retcode != mt5.TRADE_RETCODE_DONE:
                            time.sleep(0.3)
                            tick = mt5.symbol_info_tick(m_pos.symbol)
                            if tick:
                                order_request["price"] = tick.ask if order_type == mt5.ORDER_TYPE_BUY else tick.bid
                                res = mt5.order_send(order_request)

                        if res and res.retcode == mt5.TRADE_RETCODE_DONE:
                            orders_mutated = True
                            current_copier_trades += 1
                            copier_ticket = getattr(res, 'order', getattr(res, 'deal', 0))
                            exec_price = float(price)
                            time.sleep(0.2)
                            p_check = mt5.positions_get(ticket=copier_ticket)
                            if p_check and len(p_check) > 0 and p_check[0].price_open > 0:
                                exec_price = float(p_check[0].price_open)
                                copier_ticket = p_check[0].ticket
                            else:
                                live_c_pos = mt5.positions_get(symbol=m_pos.symbol)
                                if live_c_pos:
                                    for lp in live_c_pos:
                                        if lp.magic == strat_magic:
                                            copier_ticket = lp.ticket
                                            exec_price = float(lp.price_open)
                                            break

                            print(f"{Fore.GREEN}[Trade Mirrored] Master #{m_ticket} ({m_pos.symbol} {'BUY' if m_pos.type == 0 else 'SELL'}) -> Copier #{copier_login} executed {lot} lots at {exec_price}{Style.RESET_ALL}")
                            try:
                                db.tradelogs.insert_one({
                                    "subscriptionId": sub['_id'],
                                    "strategyId": strategy_id,
                                    "copierUserId": sub.get('copierUserId'),
                                    "symbol": m_pos.symbol,
                                    "type": 'BUY' if m_pos.type == 0 else 'SELL',
                                    "lots": float(lot),
                                    "openPrice": float(exec_price),
                                    "masterTicket": int(m_ticket),
                                    "copierTicket": int(copier_ticket or 0),
                                    "openTime": datetime.now(),
                                    "stopLoss": float(m_pos.sl) if m_pos.sl else None,
                                    "takeProfit": float(m_pos.tp) if m_pos.tp else None,
                                    "status": 'OPEN',
                                    "createdAt": datetime.now(),
                                    "updatedAt": datetime.now(),
                                })
                            except Exception as log_err:
                                pass
                            event_bus.broadcast("trade_event", {
                                "action": "MIRRORED",
                                "strategyId": str(strategy_id),
                                "traderName": trader_name,
                                "copierUserId": str(sub.get('copierUserId') or ''),
                                "copierLogin": str(copier_login),
                                "symbol": str(m_pos.symbol),
                                "type": 'BUY' if m_pos.type == 0 else 'SELL',
                                "lots": float(lot),
                            })
                        else:
                            print(f"{Fore.RED}[Mirror Failed] Order for #{copier_login} failed: {res.comment if res else mt5.last_error()}{Style.RESET_ALL}")

            # Persist live balance/snapshot after close/open orders so execution is never delayed
            try:
                fresh_acc = mt5.account_info() if orders_mutated else copier_account
                fresh_pos = mt5.positions_get() if orders_mutated else copier_positions
                if not fresh_acc or fresh_acc.login != copier_login_int:
                    fresh_acc = copier_account
                if fresh_pos is None:
                    fresh_pos = copier_positions

                bal_rounded = round(float(fresh_acc.balance), 2)
                eq_rounded = round(float(fresh_acc.equity), 2)
                if copier_user_id:
                    db.users.update_one(
                        {'_id': copier_user_id},
                        {
                            '$set': {
                                'mt5Account.balance': bal_rounded,
                                'mt5Account.equity': eq_rounded,
                                'mt5Account.marginFree': round(float(fresh_acc.margin_free), 2),
                                'mt5Account.margin': round(float(fresh_acc.margin), 2),
                                'mt5Account.currency': str(fresh_acc.currency),
                                'mt5Account.leverage': int(fresh_acc.leverage),
                                'mt5Account.lastSyncTime': datetime.now(),
                            }
                        }
                    )
                db.subscriptions.update_one(
                    {'_id': sub['_id']},
                    {'$set': {'currentBalance': bal_rounded, 'currentEquity': eq_rounded}}
                )
                if copier_user_id:
                    _persist_and_broadcast_copier_snapshot(
                        db, strategy_id, copier_user_id, copier_login, trader_name, fresh_acc, fresh_pos
                    )
            except Exception:
                pass

def expire_overdue_subscriptions(db):
    """Marks active subscriptions past their 30-day expiryDate as EXPIRED and updates strategy counts."""
    now_utc = datetime.now(timezone.utc)
    overdue = list(db.subscriptions.find(
        {'status': 'ACTIVE', 'expiryDate': {'$lte': now_utc}},
        {'_id': 1, 'strategyId': 1, 'mt5Login': 1, 'strategyTitle': 1},
    ))
    if not overdue:
        return

    overdue_ids = [s['_id'] for s in overdue]
    db.subscriptions.update_many(
        {'_id': {'$in': overdue_ids}, 'status': 'ACTIVE'},
        {'$set': {'status': 'EXPIRED', 'updatedAt': now_utc}},
    )
    db.copieraccounts.update_many(
        {'connectedSubscriptionId': {'$in': overdue_ids}},
        {'$unset': {
            'connectedStrategyId': '',
            'connectedStrategyTitle': '',
            'connectedTraderName': '',
            'connectedSubscriptionId': '',
        }},
    )

    affected_strategies = {s.get('strategyId') for s in overdue if s.get('strategyId')}
    for sid in affected_strategies:
        active_count = db.subscriptions.count_documents({'strategyId': sid, 'status': 'ACTIVE'})
        db.strategies.update_one({'_id': sid}, {'$set': {'subscribersCount': active_count}})

    print(f"{Fore.YELLOW}[Subscription Expiry] Auto-expired {len(overdue_ids)} subscription(s) past 30-day cycle.{Style.RESET_ALL}")


def run_worker():
    print_banner()

    db = connect_db()
    if db is None:
        print(f"{Fore.RED}[Fatal] Cannot start worker without database connection.{Style.RESET_ALL}")
        return

    if not init_mt5(db):
        print(f"{Fore.RED}[Fatal] Cannot start worker without active MT5 terminal.{Style.RESET_ALL}")
        return

    print(f"\n{Fore.CYAN}[Worker Ready] Starting multi-master polling loop + 250ms live tick engine... Press Ctrl+C to stop.{Style.RESET_ALL}\n")

    tick_thread = threading.Thread(target=run_tick_engine, daemon=True)
    tick_thread.start()

    loop_count = 0

    while RUNNING:
        try:
            loop_count += 1
            if loop_count % 10 == 1:
                try:
                    expire_overdue_subscriptions(db)
                except Exception as exp_err:
                    print(f"{Fore.YELLOW}[Expiry Check Warn] {exp_err}{Style.RESET_ALL}")

            # Fetch active & pending strategies with encrypted investor passwords (skip REJECTED/PAUSED)
            strategies = list(db.strategies.find({
                'encryptedInvestorPassword': {'$exists': True, '$ne': ''},
                'verifiedStatus': {'$in': ['VERIFIED', 'PENDING_REVIEW']},
            }))

            if loop_count % 30 == 1:
                total_active_subs = db.subscriptions.count_documents({'status': 'ACTIVE'})
                now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                print(f"{Fore.BLUE}[Heartbeat {now_str}] Strategies Monitored: {len(strategies)} | Active Copier Subs: {total_active_subs}{Style.RESET_ALL}")

            # Prioritize strategies with active subscribers or active live probation on every poll;
            # sync idle/unverified strategies every 30s so they don't starve live copying.
            active_strategy_ids = set(
                str(sid) for sid in db.subscriptions.distinct('strategyId', {'status': 'ACTIVE'})
            )
            now_loop_ts = time.time()
            master_audit_cache = {}
            for strategy in strategies:
                sid_str = str(strategy['_id'])
                is_probation_active = (
                    strategy.get('verifiedStatus') == 'PENDING_REVIEW'
                    and bool(strategy.get('ownershipVerified'))
                    and strategy.get('probationStatus') in ('MONITORING', 'PASSED_WAITING_ADMIN')
                )
                is_priority = ((strategy.get('verifiedStatus') == 'VERIFIED') and (sid_str in active_strategy_ids)) or is_probation_active
                if not is_priority:
                    if now_loop_ts - _last_idle_strategy_sync.get(sid_str, 0.0) < 30.0:
                        continue
                    _last_idle_strategy_sync[sid_str] = now_loop_ts
                sync_trades_for_strategy(strategy, db, master_audit_cache)

            time.sleep(min(0.6, config.POLL_INTERVAL_SECONDS) if active_strategy_ids else config.POLL_INTERVAL_SECONDS)

        except Exception as e:
            print(f"{Fore.RED}[Worker Exception] Unexpected error in polling loop: {str(e)}{Style.RESET_ALL}")
            time.sleep(config.POLL_INTERVAL_SECONDS * 2)

if __name__ == '__main__':
    run_worker()
