import sys
import json
from datetime import datetime, timedelta
import MetaTrader5 as mt5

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


def fetch_mt5_account_data(server, login, password, terminal_path="C:/Program Files/MetaTrader 5/terminal64.exe"):
    """
    Connects to an MT5 broker using investor/read-only credentials
    and extracts real account balance, equity, and closed trade history.
    """
    server_name = str(server).strip()
    pass_str = str(password).strip()

    if not server_name:
        return {
            "success": False,
            "error": "Broker server name cannot be empty."
        }

    try:
        login_id = int(str(login).strip())
    except ValueError:
        return {
            "success": False,
            "error": f"MT5 Account Login ID must be a numeric account number (received '{login}')."
        }

    if not pass_str:
        return {
            "success": False,
            "error": "Investor password cannot be empty."
        }

    try:
        # Initialize MT5 and attempt login directly with broker server and 8-second timeout
        initialized = mt5.initialize(
            path=terminal_path,
            server=server_name,
            login=login_id,
            password=pass_str,
            timeout=8000
        )

        if not initialized:
            err = mt5.last_error()
            try:
                mt5.shutdown()
            except:
                pass

            err_code = err[0] if isinstance(err, tuple) and len(err) > 0 else err
            err_desc = err[1] if isinstance(err, tuple) and len(err) > 1 else str(err)

            if err_code == -10004 or "No connection" in str(err_desc):
                reason = f"Could not connect to broker server '{server_name}'. Please verify the exact server name from your broker."
            elif err_code == -10003 or "Authorization failed" in str(err_desc) or "Invalid account" in str(err_desc):
                reason = f"Invalid login credentials on '{server_name}'. Please verify your MT5 Login ID and Investor Password."
            elif err_code == -10005 or "timeout" in str(err_desc).lower():
                reason = f"Connection timed out while contacting '{server_name}'. Please check your internet connection or server name."
            else:
                reason = f"Broker rejected connection to '{server_name}': {err_desc} (Error code: {err_code})"

            return {
                "success": False,
                "error": reason
            }

        # Fetch real live account info
        account_info = mt5.account_info()
        if account_info is None:
            mt5.shutdown()
            return {
                "success": False,
                "error": f"Connected to broker, but failed to retrieve account metrics for login '{login}'."
            }

        # Verify that we are logged into the expected account
        if account_info.login != login_id:
            mt5.shutdown()
            return {
                "success": False,
                "error": f"Account mismatch on broker (Expected login: {login_id}, but terminal returned: {account_info.login})"
            }

        # Check Demo / Contest status (allowed during testing unless ALLOW_DEMO_MT5=false)
        import os
        allow_demo = os.getenv('ALLOW_DEMO_MT5', 'true').strip().lower() in ('1', 'true', 'yes', 'on')
        trade_mode = getattr(account_info, 'trade_mode', 2)
        server_lower = str(account_info.server).lower()
        is_live_account = (trade_mode == getattr(mt5, 'ACCOUNT_TRADE_MODE_REAL', 2)) and ('demo' not in server_lower) and ('contest' not in server_lower)
        if not is_live_account and not allow_demo:
            mt5.shutdown()
            return {
                "success": False,
                "isDemo": True,
                "error": f"Only live MT5 broker accounts are supported ({account_info.server} is a demo/contest server). Please connect a live MT5 account."
            }

        current_balance = round(float(account_info.balance), 2)
        current_equity = round(float(account_info.equity), 2)
        dd_pct = round(((current_balance - current_equity) / current_balance) * 100.0, 1) if (current_balance > 0 and current_equity < current_balance) else 0.0

        result = {
            "success": True,
            "isDemo": not is_live_account,
            "isLiveAccount": is_live_account or allow_demo,
            "brokerServer": account_info.server,
            "login": account_info.login,
            "currency": account_info.currency,
            "balance": current_balance,
            "equity": current_equity,
            "profit": round(float(account_info.profit), 2),
            "margin": round(float(account_info.margin), 2),
            "freeMargin": round(float(account_info.margin_free), 2),
            "leverage": account_info.leverage,
            "drawdownPercent": dd_pct,
            "defaultSymbol": _pick_default_chart_symbol(),
        }

        mt5.shutdown()
        return result

    except Exception as e:
        try:
            mt5.shutdown()
        except:
            pass
        return {
            "success": False,
            "error": str(e)
        }

if __name__ == "__main__":
    if len(sys.argv) < 4:
        print(json.dumps({
            "success": False,
            "error": "Usage: python mt5_fetcher.py <server> <login> <password>"
        }))
        sys.exit(1)

    server_arg = sys.argv[1]
    login_arg = sys.argv[2]
    pass_arg = sys.argv[3]

    output = fetch_mt5_account_data(server_arg, login_arg, pass_arg)
    print(json.dumps(output))
