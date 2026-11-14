import time
import sys
import os
import signal
from datetime import datetime
from pymongo import MongoClient
import MetaTrader5 as mt5
from colorama import init, Fore, Style

import config
from crypto_utils import decrypt_password

# Initialize Colorama for clean terminal output
init(autoreset=True)

RUNNING = True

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
            if seed_login and seed_pass and seed_server and path:
                initialized = mt5.initialize(
                    path=path,
                    server=str(seed_server),
                    login=int(seed_login),
                    password=str(seed_pass),
                    timeout=12000
                )
            elif path:
                initialized = mt5.initialize(path=path, timeout=8000)
            else:
                initialized = mt5.initialize(timeout=8000)
                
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
    """Logs into an MT5 account on the local terminal"""
    try:
        login_int = int(login_id)
    except ValueError:
        return False, f"Invalid login ID: {login_id}"

    curr = mt5.account_info()
    if curr and curr.login == login_int:
        return True, "Already logged in"

    res = mt5.login(login=login_int, password=str(password), server=str(server))
    if not res:
        err = mt5.last_error()
        if err and len(err) > 0 and err[0] in (-10001, -10004, -10005):
            print(f"{Fore.YELLOW}[MT5 Reconnect] Terminal disconnected, re-initializing MT5 with credentials...{Style.RESET_ALL}")
            mt5.shutdown()
            time.sleep(1)
            std_path = r"C:\Program Files\MetaTrader 5\terminal64.exe"
            path = config.MT5_TERMINAL_PATH if (config.MT5_TERMINAL_PATH and os.path.exists(config.MT5_TERMINAL_PATH)) else (std_path if os.path.exists(std_path) else None)
            if path:
                res = mt5.initialize(path=path, server=str(server), login=login_int, password=str(password), timeout=12000)
            else:
                res = mt5.initialize(server=str(server), login=login_int, password=str(password), timeout=12000)
            if res:
                time.sleep(0.3)
                return True, "Reconnected and logged in"
        return False, f"Login failed for #{login_id} on {server}: {err}"
    
    time.sleep(0.3)
    return True, "Success"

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

def sync_trades_for_strategy(strategy, db):
    """Synchronizes open master positions to all active copiers"""
    strategy_id = strategy['_id']
    trader_name = strategy.get('traderName', 'Master')
    master_login = strategy.get('mt5Login')
    master_server = strategy.get('mt5Server')

    # Find all active subscriptions for this strategy
    subs = list(db.subscriptions.find({
        'strategyId': strategy_id,
        'status': 'ACTIVE'
    }))

    if not subs:
        return

    # Deduplicate subscriptions by copier login
    seen_logins = set()
    unique_subs = []
    for s in subs:
        l = s.get('mt5Login')
        if l and l != 'Pending MT5 setup' and l not in seen_logins:
            seen_logins.add(l)
            unique_subs.append(s)

    if not unique_subs:
        return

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

    # Login to Master Account (Read-Only)
    ok, err = login_account(master_login, master_pass, master_server)
    if not ok:
        print(f"{Fore.YELLOW}[Master Login Warn] {err}{Style.RESET_ALL}")
        return

    master_account = mt5.account_info()
    if not master_account:
        return

    master_balance = master_account.balance
    master_equity = master_account.equity

    # Fetch currently open master positions with connection guard
    master_positions = mt5.positions_get()
    if master_positions is None:
        err = mt5.last_error()
        print(f"{Fore.YELLOW}[Master Position Error] Failed to read master #{master_login} positions: {err}. Skipping to avoid false closes.{Style.RESET_ALL}")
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

        copier_account = mt5.account_info()
        if not copier_account:
            continue

        copier_user_id = sub.get('copierUserId')

        # Sync live financial metrics to User record
        try:
            if copier_user_id:
                db.users.update_one(
                    {'_id': copier_user_id},
                    {
                        '$set': {
                            'mt5Account.balance': round(float(copier_account.balance), 2),
                            'mt5Account.equity': round(float(copier_account.equity), 2),
                            'mt5Account.marginFree': round(float(copier_account.margin_free), 2),
                            'mt5Account.margin': round(float(copier_account.margin), 2),
                            'mt5Account.currency': str(copier_account.currency),
                            'mt5Account.leverage': int(copier_account.leverage),
                            'mt5Account.lastSyncTime': datetime.now(),
                        }
                    }
                )
        except Exception:
            pass

        # 1. Emergency Stop Equity Floor Check
        stop_equity = sub.get('emergencyStopEquity')
        if stop_equity and copier_account.equity < float(stop_equity):
            print(f"{Fore.RED}[EMERGENCY STOP TRIGGERED] Account #{copier_login} equity (${copier_account.equity}) fell below safety floor (${stop_equity})! Closing positions...{Style.RESET_ALL}")
            c_open = mt5.positions_get()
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

        # Save live snapshot distinguishing AlphaSync vs Manual trades
        try:
            if copier_user_id:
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
                db.copier_snapshots.update_one(
                    {"copierUserId": copier_user_id},
                    {
                        "$set": {
                            "copierUserId": copier_user_id,
                            "copierLogin": str(copier_login),
                            "positions": pos_docs,
                            "balance": round(float(copier_account.balance), 2),
                            "equity": round(float(copier_account.equity), 2),
                            "marginFree": round(float(copier_account.margin_free), 2),
                            "margin": round(float(copier_account.margin), 2),
                            "currency": str(copier_account.currency),
                            "updatedAt": datetime.now(),
                        }
                    },
                    upsert=True
                )
                db.copier_accounts.update_one(
                    {"userId": copier_user_id, "login": str(copier_login)},
                    {
                        "$set": {
                            "balance": round(float(copier_account.balance), 2),
                            "equity": round(float(copier_account.equity), 2),
                            "marginFree": round(float(copier_account.margin_free), 2),
                            "margin": round(float(copier_account.margin), 2),
                            "currency": str(copier_account.currency),
                            "leverage": int(copier_account.leverage),
                            "status": "ONLINE",
                            "lastSyncTime": datetime.now(),
                        }
                    }
                )
        except Exception:
            pass

        strat_magic = get_strategy_magic(strategy_id)
        strat_tag = str(strategy_id)[-4:]

        # Query open tradelogs for THIS specific strategy and copier
        strategy_open_logs = list(db.tradelogs.find({
            "strategyId": strategy_id,
            "copierUserId": copier_user_id,
            "status": 'OPEN'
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
                    else:
                        print(f"{Fore.RED}[Mirror Failed] Order for #{copier_login} failed: {res.comment if res else mt5.last_error()}{Style.RESET_ALL}")

def run_worker():
    print_banner()

    db = connect_db()
    if db is None:
        print(f"{Fore.RED}[Fatal] Cannot start worker without database connection.{Style.RESET_ALL}")
        return

    if not init_mt5(db):
        print(f"{Fore.RED}[Fatal] Cannot start worker without active MT5 terminal.{Style.RESET_ALL}")
        return

    print(f"\n{Fore.CYAN}[Worker Ready] Starting multi-master polling loop... Press Ctrl+C to stop.{Style.RESET_ALL}\n")

    loop_count = 0

    while RUNNING:
        try:
            loop_count += 1
            # Fetch all active verified strategies
            strategies = list(db.strategies.find({'verifiedStatus': 'VERIFIED'}))

            if loop_count % 30 == 1:
                total_active_subs = db.subscriptions.count_documents({'status': 'ACTIVE'})
                now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                print(f"{Fore.BLUE}[Heartbeat {now_str}] Strategies Monitored: {len(strategies)} | Active Copier Subs: {total_active_subs}{Style.RESET_ALL}")

            for strategy in strategies:
                sync_trades_for_strategy(strategy, db)

            time.sleep(config.POLL_INTERVAL_SECONDS)

        except Exception as e:
            print(f"{Fore.RED}[Worker Exception] Unexpected error in polling loop: {str(e)}{Style.RESET_ALL}")
            time.sleep(config.POLL_INTERVAL_SECONDS * 2)

if __name__ == '__main__':
    run_worker()
