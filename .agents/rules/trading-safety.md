# MT5 & Trading Execution Safety

## Trade Execution Safeguards
- **Order Validation**: Validate all trade parameters (symbol formatting, lot sizing, stop loss / take profit) before dispatching orders to the MT5 terminal.
- **Worker Resilience**: In `vps_worker` and `scripts/mt5_fetcher.py`, implement graceful error handling for terminal disconnects, socket timeouts, and invalid symbol quotes.
- **Live Execution Precaution**: Always test trade copying logic on demo accounts before deploying changes to live accounts.
- **Fail-Safe Recovery**: If the MT5 terminal disconnects or returns trade execution errors, log sanitized errors and alert the user without crashing the worker process.
