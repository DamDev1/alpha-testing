import os
import sys
import json
import time
import queue
import socket
import threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse

# Ensure script directory is on sys.path (required for Windows embeddable Python)
_SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if _SCRIPT_DIR not in sys.path:
    sys.path.insert(0, _SCRIPT_DIR)

# Ensure UTF-8 stdout/stderr under Windows & Wine (prevents cp1252 UnicodeEncodeError)
for _stream in (sys.stdout, sys.stderr):
    try:
        if hasattr(_stream, 'reconfigure'):
            _stream.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

import config
import event_bus
import mt5_engine
import worker_copier

START_TIME = time.time()
copier_thread = None

class WorkerRequestHandler(BaseHTTPRequestHandler):
    """
    High-performance, zero-dependency HTTP server built with Python standard library.
    Eliminates external pydantic / fastapi package requirement and runs on any Python version.
    """
    
    def log_message(self, format, *args):
        # Override to keep terminal output clean
        return

    def _send_json(self, status_code: int, data: dict):
        response_bytes = json.dumps(data).encode('utf-8')
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(response_bytes)))
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()
        self.wfile.write(response_bytes)

    def do_OPTIONS(self):
        # Handle CORS preflight requests from Vercel
        self.send_response(204)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.end_headers()

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == '/health' or url.path == '/':
            uptime_sec = int(time.time() - START_TIME)
            execution_mode = os.getenv('EXECUTION_MODE', 'legacy').strip().lower()
            if execution_mode == 'fleet':
                from mt5_adapter import is_bridge_mode, check_bridge_tcp
                bridge_ready = check_bridge_tcp(timeout=1.0) if is_bridge_mode() else True
                self._send_json(200, {
                    "status": "online",
                    "mode": "fleet",
                    "bridgeMode": is_bridge_mode(),
                    "bridgeReady": bridge_ready,
                    "uptimeSeconds": uptime_sec
                })
                return

            copier_alive = copier_thread is not None and copier_thread.is_alive()
            mt5_ok = copier_alive
            if mt5_engine.MT5_LOCK.acquire(blocking=False):
                try:
                    from mt5_adapter import mt5
                    mt5_ok = (mt5.terminal_info() is not None) or mt5_engine.init_terminal(config.MT5_TERMINAL_PATH)
                except Exception:
                    mt5_ok = False
                finally:
                    mt5_engine.MT5_LOCK.release()
            self._send_json(200, {
                "status": "online" if mt5_ok else "terminal_error",
                "terminalInitialized": mt5_ok,
                "uptimeSeconds": uptime_sec,
                "copierRunning": copier_alive
            })
        elif url.path == '/events':
            if not self._is_authorized():
                return
            self.close_connection = True
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('Cache-Control', 'no-cache, no-transform')
            self.send_header('Connection', 'keep-alive')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()

            q = event_bus.subscribe()
            try:
                self.wfile.write(b'data: {"type":"connected"}\n\n')
                self.wfile.flush()
                while True:
                    try:
                        item = q.get(timeout=15.0)
                        msg = f"data: {json.dumps(item)}\n\n".encode('utf-8')
                        self.wfile.write(msg)
                        self.wfile.flush()
                    except queue.Empty:
                        self.wfile.write(b": keepalive\n\n")
                        self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, OSError):
                pass
            finally:
                event_bus.unsubscribe(q)
        else:
            self._send_json(404, {"error": "Endpoint not found"})

    def _is_authorized(self) -> bool:
        if config.WORKER_API_KEY and config.WORKER_API_KEY.strip():
            auth_header = self.headers.get('Authorization', '')
            expected = f"Bearer {config.WORKER_API_KEY.strip()}"
            if auth_header.strip() != expected:
                self._send_json(401, {"error": "Unauthorized: Invalid Worker API Key"})
                return False
        return True

    def _read_json_body(self) -> dict:
        content_length = int(self.headers.get('Content-Length', 0))
        body_bytes = self.rfile.read(content_length)
        return json.loads(body_bytes.decode('utf-8'))

    def do_POST(self):
        url = urlparse(self.path)
        if url.path == '/api/verify':
            if not self._is_authorized():
                return

            try:
                body = self._read_json_body()
                server = str(body.get('server', '')).strip()
                login_str = str(body.get('login', '')).strip()
                password = str(body.get('password', '')).strip()

                if not server or not login_str or not password:
                    self._send_json(400, {
                        "success": False,
                        "error": "Missing required fields: server, login, or password."
                    })
                    return

                login_int = int(login_str)
                since_unix = body.get('sinceUnix')
                baseline_balance = body.get('baselineBalance')
                if since_unix is not None:
                    res = mt5_engine.audit_deals_since(
                        server,
                        login_int,
                        password,
                        int(since_unix),
                        float(baseline_balance or 0.0),
                    )
                else:
                    res = mt5_engine.inspect_live_account(server, login_int, password)
                self._send_json(200, res)

            except ValueError:
                self._send_json(400, {
                    "success": False,
                    "error": "MT5 Login ID must be a numeric account number."
                })
            except Exception as e:
                self._send_json(500, {
                    "success": False,
                    "error": str(e)
                })
        elif url.path == '/api/ownership-challenge':
            if not self._is_authorized():
                return

            try:
                body = self._read_json_body()
                server = str(body.get('server', '')).strip()
                login_str = str(body.get('login', '')).strip()
                password = str(body.get('password', '')).strip()

                if not server or not login_str or not password:
                    self._send_json(400, {
                        "success": False,
                        "error": "Missing required fields: server, login, or password."
                    })
                    return

                res = mt5_engine.create_ownership_challenge(server, int(login_str), password)
                self._send_json(200 if res.get('success') else 400, res)
            except ValueError:
                self._send_json(400, {"success": False, "error": "MT5 Login ID must be numeric."})
            except Exception as e:
                self._send_json(500, {"success": False, "error": str(e)})
        elif url.path == '/api/ownership-verify':
            if not self._is_authorized():
                return

            try:
                body = self._read_json_body()
                server = str(body.get('server', '')).strip()
                login_str = str(body.get('login', '')).strip()
                password = str(body.get('password', '')).strip()
                symbol = str(body.get('symbol', '')).strip()
                target_price = body.get('targetPrice')
                broker_challenge_time = body.get('brokerChallengeTime')

                if not server or not login_str or not password or not symbol or target_price is None or broker_challenge_time is None:
                    self._send_json(400, {
                        "success": False,
                        "error": "Missing ownership challenge verification parameters."
                    })
                    return

                res = mt5_engine.verify_ownership_challenge(
                    server,
                    int(login_str),
                    password,
                    symbol,
                    float(target_price),
                    int(broker_challenge_time),
                )
                self._send_json(200 if res.get('success') else 400, res)
            except ValueError:
                self._send_json(400, {"success": False, "error": "Invalid numeric verification parameter."})
            except Exception as e:
                self._send_json(500, {"success": False, "error": str(e)})
        elif url.path == '/api/close-position':
            if not self._is_authorized():
                return

            try:
                body = self._read_json_body()
                server = str(body.get('server', '')).strip()
                login_str = str(body.get('login', '')).strip()
                password = str(body.get('password', '')).strip()
                ticket_raw = body.get('ticket')
                close_all = bool(body.get('closeAll', False))

                if not server or not login_str or not password:
                    self._send_json(400, {
                        "success": False,
                        "error": "Missing required MT5 credentials (server, login, or password)."
                    })
                    return

                login_int = int(login_str)
                ticket_int = int(ticket_raw) if (ticket_raw is not None and not close_all) else None
                res = mt5_engine.close_account_positions(server, login_int, password, ticket=ticket_int)
                status = 200 if res.get('success') else 400
                self._send_json(status, res)

            except ValueError:
                self._send_json(400, {
                    "success": False,
                    "error": "MT5 Login ID and ticket must be valid integers."
                })
            except Exception as e:
                self._send_json(500, {
                    "success": False,
                    "error": str(e)
                })
        else:
            self._send_json(404, {"error": "Endpoint not found"})

class QuietThreadingHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def handle_error(self, request, client_address):
        exc_type, _, _ = sys.exc_info()
        if exc_type in (ConnectionAbortedError, ConnectionResetError, BrokenPipeError, TimeoutError):
            return
        super().handle_error(request, client_address)

def run_server():
    global copier_thread
    server_address = ('0.0.0.0', config.PORT)
    try:
        httpd = QuietThreadingHTTPServer(server_address, WorkerRequestHandler)
    except OSError as bind_err:
        print(f"[Worker] ERROR: Port {config.PORT} bind failed ({bind_err}). Exiting.", flush=True)
        sys.exit(1)

    execution_mode = os.getenv('EXECUTION_MODE', 'legacy').strip().lower()
    if execution_mode != 'fleet':
        try:
            copier_thread = threading.Thread(target=worker_copier.run_worker, daemon=True)
            copier_thread.start()
            print("[Worker] AlphaSync Trade Copier 24/7 Engine launched in background thread.", flush=True)
        except Exception as e:
            print(f"[Worker] WARNING: Could not start background trade copier: {e}", flush=True)
    else:
        print("[Worker] EXECUTION_MODE=fleet active - running in account-verification mode.", flush=True)

    print(f"[Worker] AlphaSync Worker API listening on http://0.0.0.0:{config.PORT}", flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[Worker] Shutting down server...", flush=True)
        httpd.server_close()

if __name__ == '__main__':
    run_server()
