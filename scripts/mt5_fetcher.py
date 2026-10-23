import sys
import json
from datetime import datetime, timedelta
import MetaTrader5 as mt5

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

        # Fetch real trade history (last 180 days)
        from_date = datetime.now() - timedelta(days=180)
        to_date = datetime.now()
        deals = mt5.history_deals_get(from_date, to_date)

        closed_trades = []
        total_profit = 0.0
        wins = 0
        losses = 0

        if deals:
            for deal in deals:
                if deal.entry == mt5.DEAL_ENTRY_OUT:
                    profit = float(deal.profit)
                    total_profit += profit
                    if profit > 0:
                        wins += 1
                    elif profit < 0:
                        losses += 1

                    trade_type = "BUY" if deal.type == mt5.DEAL_TYPE_BUY else "SELL"
                    closed_trades.append({
                        "id": str(deal.ticket),
                        "symbol": deal.symbol,
                        "type": trade_type,
                        "lots": float(deal.volume),
                        "openPrice": float(deal.price),
                        "closePrice": float(deal.price),
                        "profit": round(profit, 2),
                        "closeTime": datetime.fromtimestamp(deal.time).strftime('%Y-%m-%d %H:%M:%S')
                    })

        total_closed = len(closed_trades)
        win_rate = round((wins / total_closed * 100), 1) if total_closed > 0 else 0.0

        closed_trades.sort(key=lambda t: t['closeTime'], reverse=True)
        last_trade = closed_trades[0] if closed_trades else None

        result = {
            "success": True,
            "brokerServer": account_info.server,
            "login": account_info.login,
            "currency": account_info.currency,
            "balance": round(float(account_info.balance), 2),
            "equity": round(float(account_info.equity), 2),
            "profit": round(float(account_info.profit), 2),
            "leverage": account_info.leverage,
            "winRatePercent": win_rate,
            "totalTrades": total_closed,
            "winsCount": wins,
            "lossesCount": losses,
            "lastTrade": last_trade,
            "recentTrades": closed_trades[:15]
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
