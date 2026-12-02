import os
import socket
import threading
from datetime import datetime

MT5_BRIDGE_HOST = os.getenv('MT5_BRIDGE_HOST', '').strip()
MT5_BRIDGE_PORT = int(os.getenv('MT5_BRIDGE_PORT', '8001'))


def is_bridge_mode() -> bool:
    return bool(MT5_BRIDGE_HOST)


def check_bridge_tcp(timeout: float = 1.0) -> bool:
    """Fast non-blocking TCP probe to check if mt5-vnc RPyC bridge is accepting connections."""
    if not MT5_BRIDGE_HOST:
        return True
    try:
        with socket.create_connection((MT5_BRIDGE_HOST, MT5_BRIDGE_PORT), timeout=timeout):
            return True
    except OSError:
        return False


def _sanitize_arg(val):
    """Convert local Linux datetime objects to integer Unix timestamps so Windows MetaTrader5 C-API accepts them cleanly over RPyC."""
    if isinstance(val, datetime):
        return int(val.timestamp())
    return val


class _MT5BridgeProxy:
    """
    Direct RPyC client proxy to the remote Windows MetaTrader5 module running inside
    gmag11/metatrader5_vnc (port 8001). Avoids PyPI mt5linux syntax bugs on Python 3.11+
    and automatically reconnects if mt5-vnc restarts.
    """

    def __init__(self, host: str, port: int):
        self._host = host
        self._port = port
        self._lock = threading.RLock()
        self._conn = None
        self._remote_mt5 = None

    def _get_remote(self, force_reconnect: bool = False):
        with self._lock:
            if self._remote_mt5 is None or force_reconnect:
                if self._conn is not None:
                    try:
                        self._conn.close()
                    except Exception:
                        pass
                import rpyc  # type: ignore[import-not-found]
                self._conn = rpyc.classic.connect(self._host, self._port)
                self._conn._config['sync_request_timeout'] = 60
                self._remote_mt5 = self._conn.modules.MetaTrader5
            return self._remote_mt5

    def reset(self):
        with self._lock:
            if self._conn is not None:
                try:
                    self._conn.close()
                except Exception:
                    pass
            self._conn = None
            self._remote_mt5 = None

    def __getattr__(self, name: str):
        remote = self._get_remote()
        attr = getattr(remote, name)
        if not callable(attr):
            return attr

        def _wrapped(*args, **kwargs):
            clean_args = tuple(_sanitize_arg(a) for a in args)
            clean_kwargs = {k: _sanitize_arg(v) for k, v in kwargs.items()}
            try:
                return getattr(self._get_remote(), name)(*clean_args, **clean_kwargs)
            except (EOFError, ConnectionError, OSError):
                return getattr(self._get_remote(force_reconnect=True), name)(*clean_args, **clean_kwargs)

        return _wrapped


if is_bridge_mode():
    mt5 = _MT5BridgeProxy(MT5_BRIDGE_HOST, MT5_BRIDGE_PORT)
else:
    import MetaTrader5 as mt5  # type: ignore[no-redef]
