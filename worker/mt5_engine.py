import os
import time
import random
import shutil
import subprocess
import threading
from pathlib import Path
from datetime import datetime, timedelta
import MetaTrader5 as mt5
import config

MT5_LOCK = threading.RLock()
REPO_ROOT = Path(__file__).resolve().parent.parent
TERMINAL_PATH = os.getenv("MT5_TERMINAL_PATH", "C:/Program Files/MetaTrader 5/terminal64.exe")
USE_ISOLATED_VERIFIER = os.getenv("MT5_USE_ISOLATED_VERIFIER", "true").strip().lower() not in ("0", "false", "no", "off")
VERIFIER_ROOM_DIR = Path(
    os.getenv("MT5_VERIFIER_DIR", str(REPO_ROOT / "fleet" / ".local-rooms" / "_verifier"))
).resolve()

_VERIFIER_COMMON_INI = "\r\n".join([
    "[Common]",
    "NewsEnable=0",
    "MaxBars=5000",
    "KeepPrivate=1",
    "",
    "[Experts]",
    "AllowLiveTrading=1",
    "AllowDllImport=1",
    "Enabled=1",
    "Account=0",
    "Profile=0",
    "",
])


def _write_utf16le(file_path: Path, text: str) -> None:
    normalized = text.replace("\r\n", "\n").replace("\r", "\n").replace("\n", "\r\n")
    data = b"\xff\xfe" + normalized.encode("utf-16-le")
    file_path.write_bytes(data)


def _discover_source_terminal_exe() -> str | None:
    candidates: list[Path] = []
    for raw in (
        config.MT5_TERMINAL_PATH,
        os.getenv("MT5_TERMINAL_PATH"),
        TERMINAL_PATH,
    ):
        if raw and str(raw).strip():
            candidates.append(Path(str(raw).strip()))

    src_dir = os.getenv("MT5_SOURCE_DIR", "").strip()
    if src_dir:
        candidates.append(Path(src_dir) / "terminal64.exe")

    candidates.extend([
        Path(r"C:\Program Files\MetaTrader 5\terminal64.exe"),
        Path(r"C:\Program Files (x86)\MetaTrader 5\terminal64.exe"),
    ])

    for base in (Path(r"C:\Program Files"), Path(r"C:\Program Files (x86)")):
        try:
            if base.exists():
                for child in base.iterdir():
                    if child.is_dir() and ("metatrader" in child.name.lower() or "mt5" in child.name.lower()):
                        candidates.append(child / "terminal64.exe")
        except OSError:
            pass

    # Also check existing Fleet rooms for a LiveUpdated newer terminal64.exe
    rooms_root = REPO_ROOT / "fleet" / ".local-rooms"
    try:
        if rooms_root.exists():
            for child in rooms_root.iterdir():
                if child.is_dir() and not child.name.startswith("_"):
                    candidates.append(child / "terminal64.exe")
    except OSError:
        pass

    best_path: Path | None = None
    best_mtime = -1.0
    seen: set[str] = set()
    for cand in candidates:
        try:
            resolved = str(cand.resolve()).lower()
            if resolved in seen:
                continue
            seen.add(resolved)
            if cand.is_file():
                st = cand.stat()
                if st.st_size > 0 and st.st_mtime > best_mtime:
                    best_mtime = st.st_mtime
                    best_path = cand
        except OSError:
            continue

    return str(best_path) if best_path else None


def _find_newest_servers_dat(source_exe: str | None = None) -> Path | None:
    candidates: list[Path] = []
    appdata = os.getenv("APPDATA")
    if appdata:
        term_root = Path(appdata) / "MetaQuotes" / "Terminal"
        try:
            if term_root.exists():
                for entry in term_root.iterdir():
                    if entry.is_dir():
                        candidates.append(entry / "config" / "servers.dat")
        except OSError:
            pass

    if source_exe:
        src_dir = Path(source_exe).parent
        candidates.append(src_dir / "Config" / "servers.dat")
        candidates.append(src_dir / "config" / "servers.dat")

    rooms_root = REPO_ROOT / "fleet" / ".local-rooms"
    try:
        if rooms_root.exists():
            for entry in rooms_root.iterdir():
                if entry.is_dir() and not entry.name.startswith("_"):
                    candidates.append(entry / "config" / "servers.dat")
    except OSError:
        pass

    best_file: Path | None = None
    best_mtime = -1.0
    for cand in candidates:
        try:
            if cand.is_file():
                st = cand.stat()
                if st.st_size > 0 and st.st_mtime > best_mtime:
                    best_mtime = st.st_mtime
                    best_file = cand
        except OSError:
            continue
    return best_file


def _stop_terminal_by_exe_path(exe_path: Path) -> None:
    if os.name != "nt":
        return
    try:
        escaped = str(exe_path.resolve()).lower().replace("'", "''")
        ps_cmd = (
            "Get-Process -Name terminal64 -ErrorAction SilentlyContinue | "
            f"Where-Object {{ $_.Path -and $_.Path.ToLower() -eq '{escaped}' }} | "
            "Stop-Process -Force -ErrorAction SilentlyContinue"
        )
        subprocess.run(
            ["powershell.exe", "-NoProfile", "-Command", ps_cmd],
            capture_output=True,
            timeout=8,
            check=False,
        )
    except Exception:
        pass


def _sync_verifier_servers_dat(verifier_dir: Path, source_exe: str | None = None) -> bool:
    """Copies the newest broker servers.dat into _verifier/config/ if missing or newer. Returns True if updated."""
    dest_servers = verifier_dir / "config" / "servers.dat"
    newest = _find_newest_servers_dat(source_exe)
    if not newest:
        return False
    try:
        if newest.resolve() == dest_servers.resolve():
            return False
        if dest_servers.is_file():
            src_st = newest.stat()
            dst_st = dest_servers.stat()
            if src_st.st_mtime <= dst_st.st_mtime + 1.0 and src_st.st_size == dst_st.st_size:
                return False
        dest_servers.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(newest, dest_servers)
        return True
    except OSError:
        return False


def _ensure_verifier_room() -> tuple[str | None, bool]:
    """
    Prepares the isolated portable MT5 verifier room (fleet/.local-rooms/_verifier/terminal64.exe)
    so account verification never hijacks your desktop MT5 or running Copier/Leader rooms.
    Returns (exe_path, portable_flag).
    """
    if not USE_ISOLATED_VERIFIER or os.name != "nt":
        src = _discover_source_terminal_exe()
        return (src or TERMINAL_PATH, False)

    source_exe = _discover_source_terminal_exe()
    if not source_exe:
        return (TERMINAL_PATH if os.path.exists(TERMINAL_PATH) else None, False)

    verifier_dir = VERIFIER_ROOM_DIR
    config_dir = verifier_dir / "config"
    dest_exe = verifier_dir / "terminal64.exe"
    common_ini = config_dir / "common.ini"

    try:
        config_dir.mkdir(parents=True, exist_ok=True)
        src_path = Path(source_exe)
        if not dest_exe.is_file():
            shutil.copy2(src_path, dest_exe)
        else:
            try:
                src_st = src_path.stat()
                dst_st = dest_exe.stat()
                if src_path.resolve() != dest_exe.resolve() and src_st.st_size != dst_st.st_size and src_st.st_mtime > dst_st.st_mtime:
                    # Only upgrade binary if verifier isn't locked by a running process
                    shutil.copy2(src_path, dest_exe)
            except OSError:
                pass

        if not common_ini.is_file():
            _write_utf16le(common_ini, _VERIFIER_COMMON_INI)

        _sync_verifier_servers_dat(verifier_dir, source_exe)
        return (str(dest_exe), True)
    except OSError:
        return (source_exe, False)


def _get_active_terminal_target(explicit_path: str | None = None) -> tuple[str | None, bool]:
    if explicit_path and str(explicit_path).strip() and not USE_ISOLATED_VERIFIER:
        return (str(explicit_path).strip(), False)
    return _ensure_verifier_room()


def _mt5_init(exe_path: str | None, portable: bool, timeout: int = 20000, **kwargs) -> bool:
    init_kwargs = {"timeout": timeout, **kwargs}
    if portable:
        init_kwargs["portable"] = True
    if exe_path and os.path.exists(exe_path):
        return bool(mt5.initialize(path=exe_path, **init_kwargs))
    return bool(mt5.initialize(**init_kwargs))


def init_terminal(path=None, timeout: int = 20000):
    exe_path, portable = _get_active_terminal_target(path)
    # Fast path if already attached to our target terminal
    term_info = mt5.terminal_info()
    if term_info is not None:
        if not exe_path:
            return True
        active_path = str(getattr(term_info, "path", "") or "").lower()
        target_dir = str(Path(exe_path).parent.resolve()).lower()
        if active_path and os.path.normpath(active_path) == os.path.normpath(target_dir):
            return True

    return _mt5_init(exe_path, portable, timeout=timeout)


def _is_account_hydrated(info) -> bool:
    if info is None:
        return False
    bal = float(getattr(info, 'balance', 0.0) or 0.0)
    eq = float(getattr(info, 'equity', 0.0) or 0.0)
    if bal <= 0.0 or eq > 0.0:
        return True
    positions = mt5.positions_get()
    if positions:
        floating = sum(float(getattr(p, 'profit', 0.0) or 0.0) for p in positions)
        if floating <= -bal * 0.85:
            return True
    return False


def wait_for_account_sync(login_id: int, timeout_sec: float = 12.0):
    """
    MetaTrader 5 switches accounts asynchronously after mt5.login() returns True.
    Wait until mt5.account_info() matches login_id AND equity has hydrated
    (avoiding stale previous-account data or transient equity=0.0 mid-handshake).
    """
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        info = mt5.account_info()
        if info is not None and info.login == login_id and _is_account_hydrated(info):
            time.sleep(0.25)
            confirm = mt5.account_info()
            if confirm is not None and confirm.login == login_id and _is_account_hydrated(confirm):
                return confirm
        time.sleep(0.2)
    return None


def _broker_family(server_name: str) -> str:
    """Normalizes a broker server name to its company prefix (e.g. 'Exness-MT5Trial9' -> 'exness')."""
    raw = str(server_name or "").strip().lower()
    if not raw:
        return ""
    for sep in ("-", "_", " ", "."):
        if sep in raw:
            raw = raw.split(sep, 1)[0]
            break
    return raw


def _build_verify_start_ini(server_clean: str, login_id: int, pass_clean: str) -> str:
    return "\r\n".join([
        "[Common]",
        f"Login={login_id}",
        f"Password={pass_clean}",
        f"Server={server_clean}",
        "KeepPrivate=1",
        "NewsEnable=0",
        "CertInstall=1",
        "ProxyEnable=0",
        "",
        "[Experts]",
        "AllowLiveTrading=1",
        "AllowDllImport=1",
        "Enabled=1",
        "Account=0",
        "Profile=0",
        "",
    ])


def _scrub_file(file_path: Path) -> None:
    try:
        if file_path.is_file():
            try:
                file_path.write_bytes(b"")
            except OSError:
                pass
            file_path.unlink(missing_ok=True)
    except OSError:
        pass


def _restart_verifier_with_startup_ini(
    exe_path: str | None,
    portable: bool,
    server_clean: str,
    login_id: int,
    pass_clean: str,
    timeout: int = 25000,
) -> tuple[bool, tuple]:
    """
    Cleanly restarts ONLY the isolated _verifier terminal using a temporary UTF-16LE
    /config:mt5-verify.ini startup file (immediately scrubbed in finally:) so cross-broker
    switches (e.g. Exness -> JustMarkets -> ICMarkets) always start fresh and never stay
    stuck on the previous broker's login.
    """
    try:
        mt5.shutdown()
    except Exception:
        pass

    if not (portable and exe_path):
        time.sleep(0.6)
        ok = _mt5_init(
            exe_path,
            portable,
            timeout=timeout,
            server=server_clean,
            login=login_id,
            password=pass_clean,
        )
        return ok, mt5.last_error()

    exe_file = Path(exe_path)
    verifier_dir = exe_file.parent
    verify_ini = verifier_dir / "mt5-verify.ini"

    _stop_terminal_by_exe_path(exe_file)
    time.sleep(0.8)
    _sync_verifier_servers_dat(verifier_dir)

    try:
        _write_utf16le(verify_ini, _build_verify_start_ini(server_clean, login_id, pass_clean))

        creation_flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) if os.name == "nt" else 0
        subprocess.Popen(
            [str(exe_file), "/portable", f"/config:{verify_ini}"],
            cwd=str(verifier_dir),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creation_flags,
        )

        # Give MT5 a brief moment to boot and read mt5-verify.ini before attaching via IPC
        time.sleep(1.8)

        attached = _mt5_init(exe_path, True, timeout=min(timeout, 20000))
        if not attached:
            return False, mt5.last_error()

        # Wait briefly for the startup ini login to complete automatically
        synced = wait_for_account_sync(login_id, timeout_sec=7.0)
        if synced is not None:
            return True, (1, "Success")

        # If MT5 booted cleanly but still hasn't switched to login_id, invoke mt5.login()
        # once on this fresh terminal so we either complete login or capture the exact broker error (e.g. -6)
        logged_in = mt5.login(login=login_id, password=pass_clean, server=server_clean, timeout=min(timeout, 15000))
        if logged_in:
            return True, (1, "Success")
        return False, mt5.last_error()
    finally:
        _scrub_file(verify_ini)


def login_to_mt5(server: str, login: int, password: str, timeout: int = 25000):
    server_clean = str(server).strip()
    login_id = int(str(login).strip())
    pass_clean = str(password).strip()

    exe_path, portable = _get_active_terminal_target()
    ipc_error_codes = (-10001, -10004, -10005)
    target_family = _broker_family(server_clean)

    # 1. Attach to the dedicated _verifier MT5 terminal (or launch it cleanly if not running)
    if init_terminal(timeout=18000):
        curr = mt5.account_info()
        curr_server = str(getattr(curr, "server", "") or "").strip()
        if (
            curr
            and curr.login == login_id
            and curr_server.lower() == server_clean.lower()
            and _is_account_hydrated(curr)
        ):
            return True, "Already logged in"

        curr_family = _broker_family(curr_server)
        is_cross_broker_switch = bool(
            portable and exe_path and curr_family and target_family and curr_family != target_family
        )

        if is_cross_broker_switch:
            # MT5 frequently stays stuck on the previous broker when hot-switching across
            # different companies via mt5.login(). Perform a clean _verifier restart with startup ini.
            ok, retry_err = _restart_verifier_with_startup_ini(
                exe_path, portable, server_clean, login_id, pass_clean, timeout=timeout
            )
            if not ok:
                retry_code = retry_err[0] if retry_err and len(retry_err) > 0 else None
                if retry_code == -6:
                    return False, (
                        f"Broker rejected login #{login_id} on '{server_clean}' (-6 Authorization failed). "
                        "Double-check your login ID, password, and exact broker server name "
                        "(if this is a new broker, add it once in desktop MT5 via File -> Open an Account)."
                    )
                return False, f"MT5 cross-broker switch failed on '{server_clean}': {retry_err}"
        else:
            logged_in = mt5.login(login=login_id, password=pass_clean, server=server_clean, timeout=timeout)
            if not logged_in:
                err = mt5.last_error()
                err_code = err[0] if err and len(err) > 0 else None

                if err_code == -6:
                    # -6 = Authorization failed (wrong password/login OR broker server not in servers.dat).
                    # Sync servers.dat from desktop MT5; if updated, restart _verifier cleanly once.
                    servers_updated = bool(portable and exe_path and _sync_verifier_servers_dat(Path(exe_path).parent))
                    if servers_updated:
                        ok, retry_err = _restart_verifier_with_startup_ini(
                            exe_path, portable, server_clean, login_id, pass_clean, timeout=timeout
                        )
                        if not ok:
                            return False, (
                                f"Broker rejected login #{login_id} on '{server_clean}' ({retry_err}). "
                                "Double-check your login ID, password, and exact broker server name."
                            )
                    else:
                        return False, (
                            f"Broker rejected login #{login_id} on '{server_clean}' (-6 Authorization failed). "
                            "Double-check your login ID, password, and exact broker server name "
                            "(if this is a new broker, add it once in desktop MT5 via File -> Open an Account)."
                        )
                elif err_code in ipc_error_codes:
                    ok, retry_err = _restart_verifier_with_startup_ini(
                        exe_path, portable, server_clean, login_id, pass_clean, timeout=timeout
                    )
                    if not ok:
                        return False, f"MT5 verifier reconnect failed on {server_clean}: {retry_err}"
                else:
                    return False, f"MT5 login failed on {server_clean}: {err}"
    else:
        # Terminal wasn't reachable yet — cleanly boot ONLY _verifier directly with startup ini
        ok, retry_err = _restart_verifier_with_startup_ini(
            exe_path, portable, server_clean, login_id, pass_clean, timeout=timeout
        )
        if not ok:
            retry_code = retry_err[0] if retry_err and len(retry_err) > 0 else None
            if retry_code == -6:
                return False, (
                    f"Broker rejected login #{login_id} on '{server_clean}' (-6 Authorization failed). "
                    "Double-check your login ID, password, and exact broker server name."
                )
            return False, f"Failed to initialize MT5 verifier for #{login_id} on {server_clean}: {retry_err}"

    synced = wait_for_account_sync(login_id, timeout_sec=10.0)
    if synced is None and portable and exe_path:
        # Safety net: if mt5.login() returned True but MT5 stayed stuck on the previous account,
        # force one clean startup-ini restart of _verifier.
        ok, retry_err = _restart_verifier_with_startup_ini(
            exe_path, portable, server_clean, login_id, pass_clean, timeout=timeout
        )
        if ok:
            synced = wait_for_account_sync(login_id, timeout_sec=10.0)
        else:
            retry_code = retry_err[0] if retry_err and len(retry_err) > 0 else None
            if retry_code == -6:
                return False, (
                    f"Broker rejected login #{login_id} on '{server_clean}' (-6 Authorization failed). "
                    "Double-check your login ID, password, and exact broker server name."
                )

    if synced is None:
        curr_after = mt5.account_info()
        got_login = getattr(curr_after, 'login', None)
        got_eq = getattr(curr_after, 'equity', None)
        return False, f"MT5 account #{login_id} did not finish syncing on {server_clean} (current login={got_login}, equity={got_eq})"

    return True, "Connected successfully"

def get_account_overview(server: str, login: int, password: str):
    with MT5_LOCK:
        success, msg = login_to_mt5(server, login, password)
        if not success:
            return {"success": False, "error": msg}

        info = mt5.account_info()
        if info is None:
            return {"success": False, "error": "Could not read account info from broker"}

        data = {
            "success": True,
            "login": info.login,
            "server": info.server,
            "currency": info.currency,
            "balance": round(float(info.balance), 2),
            "equity": round(float(info.equity), 2),
            "profit": round(float(info.profit), 2),
            "margin": round(float(info.margin), 2),
            "freeMargin": round(float(info.margin_free), 2),
            "leverage": info.leverage,
        }
        return data

def verify_and_audit_account(server: str, login: int, password: str):
    """Audits past 90 days of trades for Real Trader Verification."""
    with MT5_LOCK:
        success, msg = login_to_mt5(server, login, password)
        if not success:
            return {"success": False, "error": msg}

        login_int = int(str(login).strip())
        info = mt5.account_info()
        if info is None or info.login != login_int or not _is_account_hydrated(info):
            return {"success": False, "error": f"Failed to read hydrated metrics for #{login_int}"}

        from_date = datetime.now() - timedelta(days=90)
        to_date = datetime.now() + timedelta(days=2)
        deals = mt5.history_deals_get(from_date, to_date)

        confirm_after = mt5.account_info()
        if confirm_after is None or confirm_after.login != login_int:
            return {"success": False, "error": f"Account switched away during audit for #{login_int}"}

        trade_mode = getattr(info, 'trade_mode', 2)
        server_lower = str(info.server).lower()
        is_live_account = (trade_mode == getattr(mt5, 'ACCOUNT_TRADE_MODE_REAL', 2)) and ('demo' not in server_lower) and ('contest' not in server_lower)

        closed_trades = []
        total_profit = 0.0
        gross_profit = 0.0
        gross_loss = 0.0
        wins = 0
        losses = 0
        active_weeks_set = set()
        martingale_spikes = 0
        prev_was_loss = False
        prev_lots = 0.0

        current_balance = float(info.balance)
        current_equity = float(info.equity)

        entry_deals_by_pos = {}
        out_types = (mt5.DEAL_ENTRY_OUT, getattr(mt5, 'DEAL_ENTRY_INOUT', 2))

        if deals:
            for deal in deals:
                if deal.entry == mt5.DEAL_ENTRY_IN:
                    pos_id = getattr(deal, 'position_id', None)
                    if pos_id:
                        entry_deals_by_pos[pos_id] = {
                            "price": float(deal.price),
                            "type": "BUY" if deal.type == mt5.DEAL_TYPE_BUY else "SELL",
                        }

            for deal in deals:
                if deal.entry in out_types:
                    profit = float(deal.profit) + float(getattr(deal, 'swap', 0.0)) + float(getattr(deal, 'commission', 0.0))
                    total_profit += profit
                    lots = float(deal.volume)
                    deal_dt = datetime.fromtimestamp(deal.time)
                    active_weeks_set.add((deal_dt.year, deal_dt.isocalendar()[1]))

                    if prev_was_loss and prev_lots > 0 and lots >= prev_lots * 1.9:
                        martingale_spikes += 1

                    if profit > 0:
                        wins += 1
                        gross_profit += profit
                        prev_was_loss = False
                    elif profit < 0:
                        losses += 1
                        gross_loss += abs(profit)
                        prev_was_loss = True
                    prev_lots = lots

                    entry_info = entry_deals_by_pos.get(getattr(deal, 'position_id', None))
                    open_price = entry_info["price"] if entry_info else float(deal.price)
                    trade_type = entry_info["type"] if entry_info else ("SELL" if deal.type == mt5.DEAL_TYPE_BUY else "BUY")
                    closed_trades.append({
                        "id": str(deal.ticket),
                        "symbol": deal.symbol,
                        "type": trade_type,
                        "lots": lots,
                        "openPrice": open_price,
                        "closePrice": float(deal.price),
                        "profit": round(profit, 2),
                        "closeTime": deal_dt.strftime('%Y-%m-%d %H:%M:%S')
                    })

        total_closed = len(closed_trades)
        win_rate = round((wins / total_closed * 100), 1) if total_closed > 0 else 0.0
        profit_factor = round(gross_profit / gross_loss, 2) if gross_loss > 0 else (round(gross_profit, 2) if gross_profit > 0 else 1.0)

        starting_est = max(10.0, current_balance - total_profit)
        running_eq = starting_est
        peak_eq = starting_est
        max_dd_pct = 0.0
        for tr in closed_trades:
            running_eq += tr['profit']
            if running_eq > peak_eq:
                peak_eq = running_eq
            if peak_eq > 0:
                dd = ((peak_eq - running_eq) / peak_eq) * 100.0
                if dd > max_dd_pct:
                    max_dd_pct = dd

        if current_balance > 0 and current_equity < current_balance:
            floating_dd = ((current_balance - current_equity) / current_balance) * 100.0
            if floating_dd > max_dd_pct:
                max_dd_pct = floating_dd

        max_dd_pct = round(max_dd_pct, 1)
        gain_pct = round((total_profit / starting_est) * 100.0, 1) if starting_est > 0 else 0.0

        closed_trades.sort(key=lambda t: t['closeTime'], reverse=True)
        last_trade = closed_trades[0] if closed_trades else None

        flags = []
        if not is_live_account:
            flags.append("Demo/Contest server detected (Real live account required)")
        if total_closed < 20:
            flags.append(f"Insufficient 90-day trade count ({total_closed} trades; minimum 20-30 required)")
        if max_dd_pct > 30.0:
            flags.append(f"Max drawdown ({max_dd_pct}%) exceeds hard 30% risk limit")
        if martingale_spikes >= 2:
            flags.append("Lot-doubling after losses (Martingale risk) detected")

        passed_checks = is_live_account and (total_closed >= 20) and (max_dd_pct <= 30.0) and (martingale_spikes < 2)

        return {
            "success": True,
            "brokerServer": info.server,
            "login": info.login,
            "currency": info.currency,
            "balance": round(current_balance, 2),
            "equity": round(current_equity, 2),
            "profit": round(float(info.profit), 2),
            "leverage": info.leverage,
            "winRatePercent": win_rate,
            "gainPercent": gain_pct,
            "drawdownPercent": max_dd_pct,
            "totalTrades": total_closed,
            "winsCount": wins,
            "lossesCount": losses,
            "lastTrade": last_trade,
            "recentTrades": closed_trades[:30],
            "auditScorecard": {
                "isLiveAccount": is_live_account,
                "trades90d": total_closed,
                "maxDrawdownPercent": max_dd_pct,
                "winRatePercent": win_rate,
                "profitFactor": profit_factor,
                "netProfit90d": round(total_profit, 2),
                "activeWeeks": len(active_weeks_set),
                "martingaleDetected": martingale_spikes >= 2,
                "passedAutomatedChecks": passed_checks,
                "flags": flags,
                "auditedAt": datetime.now().isoformat()
            },
            "defaultSymbol": _pick_default_chart_symbol()
        }


def _pick_default_chart_symbol() -> str:
    """Picks a real broker-supported chart symbol (preserving suffix like EURUSDm / EURUSD.raw)."""
    try:
        all_symbols = mt5.symbols_get() or []
        full_mode = getattr(mt5, 'SYMBOL_TRADE_MODE_FULL', 4)
        tradable = [s for s in all_symbols if getattr(s, 'trade_mode', full_mode) == full_mode]
        pool = tradable if tradable else all_symbols
        for prefix in ("EURUSD", "XAUUSD", "GBPUSD", "BTCUSD"):
            for s in pool:
                if s.name.upper() == prefix:
                    return s.name
            for s in pool:
                if s.name.upper().startswith(prefix):
                    return s.name
        for s in pool:
            if getattr(s, 'visible', False):
                return s.name
        if pool:
            return pool[0].name
    except Exception:
        pass
    return "EURUSD"


def _is_real_live_account(info) -> bool:
    trade_mode = getattr(info, 'trade_mode', 2)
    server_lower = str(getattr(info, 'server', '')).lower()
    real_mode = getattr(mt5, 'ACCOUNT_TRADE_MODE_REAL', 2)
    return (
        trade_mode == real_mode
        and ('demo' not in server_lower)
        and ('contest' not in server_lower)
    )


def inspect_live_account(server: str, login: int, password: str):
    """
    Fast live onboarding check without a 90-day history audit:
    - Logs into MT5 via read-only investor credentials.
    - Immediately rejects Demo/Contest accounts.
    - Accepts any real account balance (e.g. $5+).
    """
    with MT5_LOCK:
        success, msg = login_to_mt5(server, login, password)
        if not success:
            return {"success": False, "error": msg}

        login_int = int(str(login).strip())
        info = mt5.account_info()
        if info is None or info.login != login_int or not _is_account_hydrated(info):
            return {"success": False, "error": f"Failed to read hydrated metrics for #{login_int}"}

        is_real = _is_real_live_account(info)
        if not is_real and not config.ALLOW_DEMO_ACCOUNTS:
            return {
                "success": False,
                "isDemo": True,
                "error": f"Only live MT5 broker accounts are supported ({info.server} is a demo/contest server). Please connect a live MT5 account.",
            }

        bal = round(float(info.balance), 2)
        eq = round(float(info.equity), 2)
        dd_pct = round(((bal - eq) / bal) * 100.0, 1) if (bal > 0 and eq < bal) else 0.0

        return {
            "success": True,
            "isDemo": not is_real,
            "isLiveAccount": is_real or config.ALLOW_DEMO_ACCOUNTS,
            "brokerServer": info.server,
            "login": info.login,
            "currency": info.currency,
            "balance": bal,
            "equity": eq,
            "profit": round(float(info.profit), 2),
            "margin": round(float(info.margin), 2),
            "freeMargin": round(float(info.margin_free), 2),
            "leverage": info.leverage,
            "drawdownPercent": dd_pct,
            "defaultSymbol": _pick_default_chart_symbol(),
        }


def _pick_challenge_symbol_locked():
    """Finds a broker-supported liquid symbol (with suffix awareness + weekend crypto fallback)."""
    all_symbols = mt5.symbols_get() or []
    by_name = {s.name: s for s in all_symbols}

    preferred_bases = [
        "EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "XAUUSD",
        "BTCUSD", "ETHUSD", "BTCUSDT",
    ]
    full_mode = getattr(mt5, 'SYMBOL_TRADE_MODE_FULL', 4)

    candidates = []
    for base in preferred_bases:
        if base in by_name:
            candidates.append(by_name[base])
        for s in all_symbols:
            upper = s.name.upper()
            if upper.startswith(base) and s not in candidates:
                candidates.append(s)

    for s in all_symbols[:40]:
        if s not in candidates:
            candidates.append(s)

    for sym in candidates:
        if getattr(sym, 'trade_mode', full_mode) != full_mode:
            continue
        mt5.symbol_select(sym.name, True)
        tick = mt5.symbol_info_tick(sym.name)
        info = mt5.symbol_info(sym.name)
        if not info or not tick:
            continue
        bid = float(getattr(tick, 'bid', 0.0) or 0.0)
        ask = float(getattr(tick, 'ask', 0.0) or 0.0)
        if bid <= 0.0 or ask <= 0.0:
            continue
        # Ensure tick is reasonably fresh compared to other live ticks / non-zero timestamp
        if int(getattr(tick, 'time', 0) or 0) <= 0:
            continue
        return info, tick

    return None, None


def create_ownership_challenge(server: str, login: int, password: str):
    """
    Generates a phone/desktop-friendly Buy Limit pending-order price challenge (~5% below market)
    with randomized OTP digits so the trader proves execution control over the MT5 account.
    """
    with MT5_LOCK:
        success, msg = login_to_mt5(server, login, password)
        if not success:
            return {"success": False, "error": msg}

        login_int = int(str(login).strip())
        info = mt5.account_info()
        if info is None or info.login != login_int or not _is_account_hydrated(info):
            return {"success": False, "error": f"Failed to read hydrated metrics for #{login_int}"}

        if not _is_real_live_account(info) and not config.ALLOW_DEMO_ACCOUNTS:
            return {
                "success": False,
                "isDemo": True,
                "error": f"Only live MT5 broker accounts are supported ({info.server} is a demo/contest server). Please connect a live MT5 account.",
            }

        sym_info, tick = _pick_challenge_symbol_locked()
        if not sym_info or not tick:
            return {
                "success": False,
                "marketClosed": True,
                "error": "No active market symbol tick found right now (broker market may be closed for the weekend). Try again when market opens.",
            }

        digits = int(getattr(sym_info, 'digits', 5) or 5)
        point = float(getattr(sym_info, 'point', 10 ** (-digits)) or (10 ** (-digits)))
        stops_level = int(getattr(sym_info, 'trade_stops_level', 0) or 0)
        min_vol = float(getattr(sym_info, 'volume_min', 0.01) or 0.01)
        bid = float(tick.bid)

        min_dist = max(stops_level * point * 3.0, bid * 0.03, point * 500.0)
        raw_target = max(point * 100.0, bid - max(bid * 0.05, min_dist))

        otp = random.randint(101, 998)
        if digits >= 3:
            scale = 10 ** digits
            base_int = int(round(raw_target * scale))
            otp_int = (base_int // 1000) * 1000 + otp
            target_price = round(otp_int / scale, digits)
            # Ensure target_price stays safely below bid - min_dist
            if target_price >= bid - min_dist:
                otp_int = max(otp, ((base_int // 1000) - 2) * 1000 + otp)
                target_price = round(otp_int / scale, digits)
        else:
            step_base = int(max(1000, round(raw_target)))
            target_price = float((step_base // 1000) * 1000 + otp)
            if target_price >= bid - min_dist:
                target_price = float(max(otp, ((step_base // 1000) - 1) * 1000 + otp))

        return {
            "success": True,
            "symbol": sym_info.name,
            "orderType": "BUY_LIMIT",
            "volume": round(min_vol, 2),
            "targetPrice": target_price,
            "digits": digits,
            "otpDigits": str(otp),
            "currentBid": round(bid, digits),
            "brokerChallengeTime": int(getattr(tick, 'time', 0) or int(time.time())),
        }


def verify_ownership_challenge(
    server: str,
    login: int,
    password: str,
    symbol: str,
    target_price: float,
    broker_challenge_time: int,
):
    """
    Checks active pending orders AND recently cancelled order history via investor password
    to confirm the trader placed the Buy Limit ownership challenge order.
    """
    with MT5_LOCK:
        success, msg = login_to_mt5(server, login, password)
        if not success:
            return {"success": False, "error": msg}

        login_int = int(str(login).strip())
        info = mt5.account_info()
        if info is None or info.login != login_int or not _is_account_hydrated(info):
            return {"success": False, "error": f"Failed to read hydrated metrics for #{login_int}"}

        if not _is_real_live_account(info) and not config.ALLOW_DEMO_ACCOUNTS:
            return {
                "success": False,
                "isDemo": True,
                "error": f"Only live MT5 broker accounts are supported ({info.server} is a demo/contest server). Please connect a live MT5 account.",
            }

        mt5.symbol_select(symbol, True)
        sym_info = mt5.symbol_info(symbol)
        digits = int(getattr(sym_info, 'digits', 5) or 5) if sym_info else 5
        point = float(getattr(sym_info, 'point', 10 ** (-digits)) or (10 ** (-digits)))
        tolerance = max(point * 3.0, (10 ** (-digits)) * 1.5)

        tick = mt5.symbol_info_tick(symbol)
        broker_now = int(getattr(tick, 'time', 0) or int(time.time())) if tick else int(time.time())
        min_setup_ts = int(broker_challenge_time) - 120

        active_orders = mt5.orders_get(symbol=symbol) or ()
        hist_orders = mt5.history_orders_get(
            datetime.now() - timedelta(days=2),
            datetime.now() + timedelta(days=2),
        ) or ()

        matched_order = None
        for ord_item in list(active_orders) + list(hist_orders):
            if str(getattr(ord_item, 'symbol', '')).strip() != str(symbol).strip():
                continue
            if int(getattr(ord_item, 'type', -1)) != mt5.ORDER_TYPE_BUY_LIMIT:
                continue
            setup_ts = int(getattr(ord_item, 'time_setup', 0) or 0)
            if setup_ts < min_setup_ts:
                continue
            price_open = float(getattr(ord_item, 'price_open', 0.0) or 0.0)
            if abs(price_open - float(target_price)) <= tolerance:
                matched_order = ord_item
                break

        if not matched_order:
            return {
                "success": False,
                "verified": False,
                "error": f"Pending Buy Limit order on {symbol} at {target_price} was not found yet. Make sure you placed it on MT5 and try again.",
            }

        bal = round(float(info.balance), 2)
        eq = round(float(info.equity), 2)
        return {
            "success": True,
            "verified": True,
            "orderTicket": int(getattr(matched_order, 'ticket', 0) or 0),
            "balance": bal,
            "equity": eq,
            "brokerServer": info.server,
            "login": info.login,
            "brokerNow": broker_now,
        }


def audit_deals_since_locked(
    login_int: int,
    since_unix: int,
    baseline_balance: float,
):
    """
    Computes realized trading metrics strictly from `since_unix` onward (caller holds MT5_LOCK).
    Ignores deposits/withdrawals/bonuses so traders cannot fake probation profit by adding funds.
    """
    info = mt5.account_info()
    if info is None or info.login != login_int or not _is_account_hydrated(info):
        return {"success": False, "error": f"Account #{login_int} not hydrated"}

    current_balance = float(info.balance)
    current_equity = float(info.equity)
    baseline = float(baseline_balance) if float(baseline_balance or 0) > 0 else max(0.01, current_balance)

    from_dt = datetime.fromtimestamp(max(0, int(since_unix) - 86400))
    to_dt = datetime.now() + timedelta(days=2)
    deals = mt5.history_deals_get(from_dt, to_dt) or ()

    trade_deal_types = (mt5.DEAL_TYPE_BUY, mt5.DEAL_TYPE_SELL)
    out_entries = (mt5.DEAL_ENTRY_OUT, getattr(mt5, 'DEAL_ENTRY_INOUT', 2))

    entry_deals_by_pos = {}
    for d in deals:
        if getattr(d, 'type', None) not in trade_deal_types:
            continue
        if getattr(d, 'entry', None) == mt5.DEAL_ENTRY_IN:
            pos_id = getattr(d, 'position_id', None)
            if pos_id:
                entry_deals_by_pos[pos_id] = {
                    "price": float(d.price),
                    "type": "BUY" if d.type == mt5.DEAL_TYPE_BUY else "SELL",
                }

    closed_trades = []
    net_profit = 0.0
    wins = 0
    running_eq = baseline
    peak_eq = baseline
    max_dd_pct = 0.0

    for d in deals:
        if getattr(d, 'type', None) not in trade_deal_types:
            continue
        if getattr(d, 'entry', None) not in out_entries:
            continue
        if int(getattr(d, 'time', 0) or 0) < int(since_unix):
            continue

        profit = (
            float(d.profit)
            + float(getattr(d, 'swap', 0.0) or 0.0)
            + float(getattr(d, 'commission', 0.0) or 0.0)
        )
        net_profit += profit
        if profit > 0:
            wins += 1

        running_eq += profit
        if running_eq > peak_eq:
            peak_eq = running_eq
        if peak_eq > 0:
            dd = ((peak_eq - running_eq) / peak_eq) * 100.0
            if dd > max_dd_pct:
                max_dd_pct = dd

        entry_info = entry_deals_by_pos.get(getattr(d, 'position_id', None))
        open_price = entry_info["price"] if entry_info else float(d.price)
        trade_type = entry_info["type"] if entry_info else ("SELL" if d.type == mt5.DEAL_TYPE_BUY else "BUY")
        deal_dt = datetime.fromtimestamp(d.time)
        closed_trades.append({
            "id": str(d.ticket),
            "symbol": d.symbol,
            "type": trade_type,
            "lots": float(d.volume),
            "openPrice": open_price,
            "closePrice": float(d.price),
            "profit": round(profit, 2),
            "closeTime": deal_dt.strftime('%Y-%m-%d %H:%M:%S'),
        })

    if current_balance > 0 and current_equity < current_balance:
        floating_dd = ((current_balance - current_equity) / current_balance) * 100.0
        if floating_dd > max_dd_pct:
            max_dd_pct = floating_dd

    total_closed = len(closed_trades)
    win_rate = round((wins / total_closed) * 100.0, 1) if total_closed > 0 else 0.0
    gain_pct = round((net_profit / baseline) * 100.0, 2) if baseline > 0 else 0.0
    closed_trades.sort(key=lambda t: t['closeTime'], reverse=True)

    return {
        "success": True,
        "balance": round(current_balance, 2),
        "equity": round(current_equity, 2),
        "closedTradesCount": total_closed,
        "netProfit": round(net_profit, 2),
        "gainPercent": gain_pct,
        "winRatePercent": win_rate,
        "drawdownPercent": round(max_dd_pct, 1),
        "lastTrade": closed_trades[0] if closed_trades else None,
        "recentTrades": closed_trades[:30],
    }


def audit_deals_since(server: str, login: int, password: str, since_unix: int, baseline_balance: float):
    with MT5_LOCK:
        success, msg = login_to_mt5(server, login, password)
        if not success:
            return {"success": False, "error": msg}
        login_int = int(str(login).strip())
        return audit_deals_since_locked(login_int, since_unix, baseline_balance)

def get_live_positions(server: str, login: int, password: str):
    success, msg = login_to_mt5(server, login, password)
    if not success:
        return []

    positions = mt5.positions_get()
    if positions is None:
        return []

    results = []
    for pos in positions:
        results.append({
            "ticket": pos.ticket,
            "symbol": pos.symbol,
            "type": "BUY" if pos.type == mt5.ORDER_TYPE_BUY else "SELL",
            "lots": float(pos.volume),
            "openPrice": float(pos.price_open),
            "currentPrice": float(pos.price_current),
            "sl": float(pos.sl),
            "tp": float(pos.tp),
            "profit": round(float(pos.profit), 2),
            "comment": str(pos.comment),
            "magic": int(pos.magic)
        })
    return results

def send_copy_order(server: str, login: int, password: str, symbol: str, order_type_str: str, lots: float, sl: float = 0.0, tp: float = 0.0, magic: int = 888001, comment: str = "AlphaSync"):
    success, msg = login_to_mt5(server, login, password)
    if not success:
        return {"success": False, "error": msg}

    symbol_info = mt5.symbol_info(symbol)
    if symbol_info is None:
        return {"success": False, "error": f"Symbol '{symbol}' not found on copier broker"}

    if not symbol_info.visible:
        if not mt5.symbol_select(symbol, True):
            return {"success": False, "error": f"Could not select symbol '{symbol}'"}

    is_buy = order_type_str.upper() == "BUY"
    order_type = mt5.ORDER_TYPE_BUY if is_buy else mt5.ORDER_TYPE_SELL
    price = mt5.symbol_info_tick(symbol).ask if is_buy else mt5.symbol_info_tick(symbol).bid

    # Normalize lots to broker steps
    lot_step = symbol_info.volume_step or 0.01
    vol = max(symbol_info.volume_min, min(symbol_info.volume_max, round(lots / lot_step) * lot_step))
    vol = round(vol, 2)

    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": symbol,
        "volume": vol,
        "type": order_type,
        "price": price,
        "sl": float(sl) if sl > 0 else 0.0,
        "tp": float(tp) if tp > 0 else 0.0,
        "deviation": 20,
        "magic": magic,
        "comment": comment[:31],
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": mt5.ORDER_FILLING_IOC,
    }

    result = mt5.order_send(request)
    if result is None or result.retcode != mt5.TRADE_RETCODE_DONE:
        retcode = getattr(result, 'retcode', 'Unknown')
        comment_res = getattr(result, 'comment', 'Order failed')
        return {"success": False, "error": f"Order failed (Code {retcode}: {comment_res})"}

    return {
        "success": True,
        "orderTicket": result.order,
        "dealTicket": result.deal,
        "volume": result.volume,
        "price": result.price
    }

def _get_symbol_filling_modes(symbol: str):
    """Returns supported MT5 filling modes for a symbol in preference order."""
    mt5.symbol_select(symbol, True)
    info = mt5.symbol_info(symbol)
    if not info:
        return [mt5.ORDER_FILLING_FOK, mt5.ORDER_FILLING_IOC, mt5.ORDER_FILLING_RETURN]

    filling = int(getattr(info, 'filling_mode', 0) or 0)
    modes = []
    if filling & 1:
        modes.append(mt5.ORDER_FILLING_FOK)
    if filling & 2:
        modes.append(mt5.ORDER_FILLING_IOC)
    modes.append(mt5.ORDER_FILLING_RETURN)
    return modes


def _close_single_position_locked(pos):
    """Closes an open MT5 position (caller must hold MT5_LOCK and be logged in)."""
    mt5.symbol_select(pos.symbol, True)
    tick = mt5.symbol_info_tick(pos.symbol)
    if tick is None:
        return {
            "success": False,
            "ticket": int(pos.ticket),
            "symbol": str(pos.symbol),
            "error": f"No live market tick available for {pos.symbol}",
        }

    is_buy = pos.type == mt5.POSITION_TYPE_BUY
    close_type = mt5.ORDER_TYPE_SELL if is_buy else mt5.ORDER_TYPE_BUY
    result = None

    for filling_mode in _get_symbol_filling_modes(pos.symbol):
        tick = mt5.symbol_info_tick(pos.symbol)
        if tick is None:
            break
        price = float(tick.bid if is_buy else tick.ask)
        request = {
            "action": mt5.TRADE_ACTION_DEAL,
            "position": int(pos.ticket),
            "symbol": pos.symbol,
            "volume": float(pos.volume),
            "type": close_type,
            "price": price,
            "deviation": 20,
            "type_time": mt5.ORDER_TIME_GTC,
            "type_filling": filling_mode,
        }
        result = mt5.order_send(request)
        if result is not None and result.retcode == mt5.TRADE_RETCODE_DONE:
            break
        retcode = getattr(result, 'retcode', None)
        # Retry with another filling mode only on unsupported filling mode (10030)
        if retcode != 10030:
            break

    if result is None or result.retcode != mt5.TRADE_RETCODE_DONE:
        retcode = getattr(result, 'retcode', 'Unknown')
        comment_res = getattr(result, 'comment', 'Close failed')
        return {
            "success": False,
            "ticket": int(pos.ticket),
            "symbol": str(pos.symbol),
            "error": f"MT5 rejected close for #{pos.ticket} (Code {retcode}: {comment_res})",
        }

    time.sleep(0.2)
    real_close_price = float(getattr(result, 'price', 0.0) or (tick.bid if is_buy else tick.ask))
    real_profit = float(getattr(pos, 'profit', 0.0) or 0.0)
    deals = mt5.history_deals_get(position=int(pos.ticket))
    if deals:
        close_deal = next((d for d in deals if getattr(d, 'entry', None) == 1), None)
        if close_deal:
            if getattr(close_deal, 'price', 0):
                real_close_price = float(close_deal.price)
            real_profit = float(getattr(close_deal, 'profit', real_profit) or 0.0)

    return {
        "success": True,
        "ticket": int(pos.ticket),
        "symbol": str(pos.symbol),
        "closePrice": real_close_price,
        "profit": round(real_profit, 2),
    }


def close_account_positions(server: str, login: int, password: str, ticket=None):
    """Closes one specific MT5 position by ticket, or all open positions on the account."""
    with MT5_LOCK:
        success, msg = login_to_mt5(server, login, password)
        if not success:
            return {"success": False, "error": msg, "closed": [], "failed": []}

        if ticket is not None:
            positions = mt5.positions_get(ticket=int(ticket))
            if not positions:
                return {
                    "success": False,
                    "error": f"Position #{ticket} is not currently open on MT5 account #{login}.",
                    "closed": [],
                    "failed": [{"ticket": int(ticket), "error": "Position not found in MT5"}],
                }
        else:
            positions = mt5.positions_get() or []
            if len(positions) == 0:
                return {
                    "success": True,
                    "closed": [],
                    "failed": [],
                    "message": f"No open positions found on MT5 account #{login}.",
                }

        closed = []
        failed = []
        for pos in positions:
            outcome = _close_single_position_locked(pos)
            if outcome.get("success"):
                closed.append(outcome)
            else:
                failed.append(outcome)

        all_ok = len(closed) > 0 and len(failed) == 0
        partial_ok = len(closed) > 0
        error_msg = None
        if failed and not closed:
            error_msg = failed[0].get("error", "Failed to close MT5 position(s).")

        return {
            "success": all_ok or partial_ok,
            "closed": closed,
            "failed": failed,
            **({"error": error_msg} if error_msg else {}),
        }


def close_copier_position(server: str, login: int, password: str, ticket: int, symbol: str, lots: float, order_type_str: str):
    res = close_account_positions(server, login, password, ticket=ticket)
    if res.get("success") and res.get("closed"):
        return {"success": True, "closedTicket": ticket, **res["closed"][0]}
    return {"success": False, "error": res.get("error", "Close failed")}

def compute_signed_usd_per_price(symbol: str, is_buy: bool, lots: float, open_price: float, current_price: float):
    """
    Uses MT5's native profit calculator to find the exact account-currency P/L change
    per +1.0 change in close price (positive for BUY, negative for SELL).
    """
    try:
        si = mt5.symbol_info(symbol)
        tick_sz = float(getattr(si, 'trade_tick_size', 0.0) or 0.0) if si else 0.0
        step = max(tick_sz * 1000.0, max(abs(float(current_price or open_price or 1.0)) * 0.001, 0.0001))
        order_type = mt5.ORDER_TYPE_BUY if is_buy else mt5.ORDER_TYPE_SELL
        p0 = mt5.order_calc_profit(order_type, symbol, float(lots), float(open_price), float(current_price))
        p1 = mt5.order_calc_profit(order_type, symbol, float(lots), float(open_price), float(current_price) + step)
        if p0 is not None and p1 is not None:
            return (float(p1) - float(p0)) / step
        if si and tick_sz > 0:
            tick_val = float(getattr(si, 'trade_tick_value', 0.0) or 0.0)
            if tick_val > 0:
                direction = 1.0 if is_buy else -1.0
                return direction * (tick_val / tick_sz) * float(lots)
    except Exception:
        pass
    return None

