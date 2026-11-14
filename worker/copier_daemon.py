import os
import time
import logging
from pymongo import MongoClient
from bson import ObjectId
from crypto_utils import decrypt_password
import mt5_engine

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')

MONGODB_URI = os.getenv("MONGODB_URI")
AES_KEY = os.getenv("AES_ENCRYPTION_KEY")

class TradeCopierDaemon:
    def __init__(self):
        if not MONGODB_URI:
            raise ValueError("MONGODB_URI environment variable is missing!")
        if not AES_KEY:
            raise ValueError("AES_ENCRYPTION_KEY environment variable is missing!")

        self.client = MongoClient(MONGODB_URI)
        self.db = self.client.get_default_database()
        if self.db is None:
            self.db = self.client["alphasync"]

        # Cache of known master open tickets: strategyId -> set of tickets
        self.known_master_positions = {}
        logging.info("Connected to MongoDB Atlas successfully.")

    def run_cycle(self):
        # 1. Fetch all active subscriptions
        active_subs = list(self.db.subscriptions.find({"status": "ACTIVE"}))
        if not active_subs:
            return

        # Group by strategyId
        subs_by_strategy = {}
        for sub in active_subs:
            s_id = str(sub.get("strategyId"))
            if s_id not in subs_by_strategy:
                subs_by_strategy[s_id] = []
            subs_by_strategy[s_id].append(sub)

        for s_id, subscribers in subs_by_strategy.items():
            try:
                self.process_strategy_copiers(s_id, subscribers)
            except Exception as e:
                logging.error(f"Error processing strategy {s_id}: {e}")

    def process_strategy_copiers(self, strategy_id_str: str, subscribers: list):
        try:
            strategy = self.db.strategies.find_one({"_id": ObjectId(strategy_id_str)})
        except:
            strategy = self.db.strategies.find_one({"_id": strategy_id_str})

        if not strategy:
            return

        # Decrypt Strategy Investor Password
        enc_pw = strategy.get("encryptedInvestorPassword")
        iv = strategy.get("iv")
        tag = strategy.get("tag")
        server = strategy.get("mt5Server")
        login = strategy.get("mt5Login")

        if not enc_pw or not iv or not tag or not server or not login:
            return

        try:
            investor_pw = decrypt_password(enc_pw, iv, tag, AES_KEY)
        except Exception as e:
            logging.error(f"Failed to decrypt investor password for strategy {strategy_id_str}: {e}")
            return

        # Get Master Live Positions
        master_positions = mt5_engine.get_live_positions(server, int(login), investor_pw)
        current_master_tickets = {p["ticket"]: p for p in master_positions}
        previous_tickets = self.known_master_positions.get(strategy_id_str, set())

        master_overview = mt5_engine.get_account_overview(server, int(login), investor_pw)
        master_equity = master_overview.get("equity", 10000.0) if master_overview.get("success") else 10000.0

        # Detect Newly Opened Master Trades
        new_tickets = set(current_master_tickets.keys()) - previous_tickets
        for ticket in new_tickets:
            trade_data = current_master_tickets[ticket]
            logging.info(f"⚡ [NEW TRADE DETECTED] Strategy {strategy_id_str}: {trade_data['type']} {trade_data['lots']} {trade_data['symbol']} @ {trade_data['openPrice']}")
            self.replicate_to_subscribers(strategy_id_str, trade_data, subscribers, master_equity)

        # Detect Closed Master Trades
        closed_tickets = previous_tickets - set(current_master_tickets.keys())
        for ticket in closed_tickets:
            logging.info(f"🔒 [CLOSED MASTER TRADE] Strategy {strategy_id_str} closed ticket #{ticket}")
            self.close_copied_positions(strategy_id_str, ticket)

        # Update cache
        self.known_master_positions[strategy_id_str] = set(current_master_tickets.keys())

    def replicate_to_subscribers(self, strategy_id_str: str, master_trade: dict, subscribers: list, master_equity: float):
        for sub in subscribers:
            sub_id = str(sub.get("_id"))
            copier_server = sub.get("mt5Server")
            copier_login = sub.get("mt5Login")
            enc_pw = sub.get("encryptedPassword")
            iv = sub.get("iv")
            tag = sub.get("tag")

            if not copier_server or not copier_login or not enc_pw or not iv or not tag:
                continue

            try:
                copier_pw = decrypt_password(enc_pw, iv, tag, AES_KEY)
            except Exception as e:
                logging.error(f"Cannot decrypt copier password for sub {sub_id}: {e}")
                continue

            # Fetch Copier Equity & Check Emergency Stop Floor
            copier_acc = mt5_engine.get_account_overview(copier_server, int(copier_login), copier_pw)
            copier_equity = copier_acc.get("equity", 2000.0) if copier_acc.get("success") else 2000.0
            
            emergency_stop = sub.get("emergencyStopEquity")
            if emergency_stop and copier_equity <= float(emergency_stop):
                logging.warning(f"⚠️ [SAFETY STOP] Copier #{copier_login} skipped: equity (${copier_equity}) <= emergency stop (${emergency_stop})")
                continue

            # Lot Sizing Calculation
            lot_mode = sub.get("lotSizingMode", "PROPORTIONAL")
            multiplier = float(sub.get("lotMultiplier", 1.0))
            if lot_mode == "FIXED":
                calc_lots = float(sub.get("lotSize", 0.05))
            else:
                ratio = (copier_equity / max(100.0, master_equity))
                calc_lots = round(master_trade["lots"] * ratio * multiplier, 2)
                calc_lots = max(0.01, calc_lots)

            # Send Order
            order_res = mt5_engine.send_copy_order(
                server=copier_server,
                login=int(copier_login),
                password=copier_pw,
                symbol=master_trade["symbol"],
                order_type_str=master_trade["type"],
                lots=calc_lots,
                sl=master_trade.get("sl", 0.0),
                tp=master_trade.get("tp", 0.0),
                magic=888001,
                comment=f"AS-{master_trade['ticket']}"
            )

            if order_res.get("success"):
                logging.info(f"✅ [COPIED] Placed on copier #{copier_login}: Ticket #{order_res['orderTicket']} ({calc_lots} lots)")
                # Store mapped position
                self.db.copier_positions.insert_one({
                    "strategyId": strategy_id_str,
                    "subscriptionId": sub_id,
                    "masterTicket": master_trade["ticket"],
                    "copierLogin": str(copier_login),
                    "copierTicket": order_res["orderTicket"],
                    "symbol": master_trade["symbol"],
                    "lots": calc_lots,
                    "type": master_trade["type"],
                    "openPrice": order_res.get("price", master_trade["openPrice"]),
                    "status": "OPEN",
                    "openedAt": time.time()
                })
            else:
                logging.error(f"❌ [COPY FAILED] Copier #{copier_login}: {order_res.get('error')}")

    def close_copied_positions(self, strategy_id_str: str, master_ticket: int):
        mapped = list(self.db.copier_positions.find({
            "strategyId": strategy_id_str,
            "masterTicket": master_ticket,
            "status": "OPEN"
        }))

        for pos in mapped:
            sub = self.db.subscriptions.find_one({"_id": ObjectId(pos["subscriptionId"])}) if ObjectId.is_valid(pos["subscriptionId"]) else self.db.subscriptions.find_one({"_id": pos["subscriptionId"]})
            if not sub:
                continue

            try:
                copier_pw = decrypt_password(sub["encryptedPassword"], sub["iv"], sub["tag"], AES_KEY)
                close_res = mt5_engine.close_copier_position(
                    server=sub["mt5Server"],
                    login=int(sub["mt5Login"]),
                    password=copier_pw,
                    ticket=pos["copierTicket"],
                    symbol=pos["symbol"],
                    lots=pos["lots"],
                    order_type_str=pos["type"]
                )
                if close_res.get("success"):
                    self.db.copier_positions.update_one({"_id": pos["_id"]}, {"$set": {"status": "CLOSED", "closedAt": time.time()}})
                    logging.info(f"✅ [CLOSED] Copier #{pos['copierLogin']} closed ticket #{pos['copierTicket']}")
            except Exception as e:
                logging.error(f"Failed to close position on copier #{pos['copierLogin']}: {e}")

    def start_loop(self, poll_interval_sec: float = 0.5):
        logging.info("🚀 [ALPHA SYNC DAEMON] Trade Copying Loop started 24/7.")
        while True:
            try:
                self.run_cycle()
            except Exception as e:
                logging.error(f"Daemon error in cycle: {e}")
            time.sleep(poll_interval_sec)

if __name__ == "__main__":
    daemon = TradeCopierDaemon()
    daemon.start_loop()

