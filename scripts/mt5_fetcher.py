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

        # Fetch real trade history (last 90 days / 3 months for Real Trader Verification Audit)
        from_date = datetime.now() - timedelta(days=90)
        to_date = datetime.now() + timedelta(days=2)
        deals = mt5.history_deals_get(from_date, to_date)

        # Check if server / account is LIVE (not Demo/Contest)
        trade_mode = getattr(account_info, 'trade_mode', 2)
        server_lower = str(account_info.server).lower()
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

        # Track running equity curve for 90-day historical max drawdown calculation
        current_balance = float(account_info.balance)
        current_equity = float(account_info.equity)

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

        # Reconstruct 90-day equity curve to compute real peak-to-trough max drawdown %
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

        # Also check current floating drawdown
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
        elif max_dd_pct > 25.0:
            flags.append(f"Caution: Drawdown ({max_dd_pct}%) is in the 25%-30% warning zone")
        if martingale_spikes >= 2:
            flags.append("Lot-doubling after losses (Martingale risk) detected")

        passed_checks = is_live_account and (total_closed >= 20) and (max_dd_pct <= 30.0) and (martingale_spikes < 2)

        result = {
            "success": True,
            "brokerServer": account_info.server,
            "login": account_info.login,
            "currency": account_info.currency,
            "balance": round(current_balance, 2),
            "equity": round(current_equity, 2),
            "profit": round(float(account_info.profit), 2),
            "leverage": account_info.leverage,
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
            }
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
