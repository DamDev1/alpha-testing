import os
import socket
import threading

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


class _MT5BridgeProxy:
    """
    Lazy, auto-reconnecting proxy around mt5linux.MetaTrader5 so worker/server.py
    starts immediately even if mt5-vnc is still booting, and recovers cleanly if
    mt5-vnc restarts.
    """

    def __init__(self, host: str, port: int):
        self._host = host
        self._port = port
        self._lock = threading.RLock()
        self._client = None

    def _get_client(self, force_reconnect: bool = False):
        with self._lock:
            if self._client is None or force_reconnect:
                from mt5linux import MetaTrader5 as RemoteMT5
                self._client = RemoteMT5(host=self._host, port=self._port)
            return self._client

    def reset(self):
        with self._lock:
            self._client = None

    def __getattr__(self, name: str):
        client = self._get_client()
        attr = getattr(client, name)
        if not callable(attr):
            return attr

        def _wrapped(*args, **kwargs):
            try:
                return getattr(self._get_client(), name)(*args, **kwargs)
            except (EOFError, ConnectionError, OSError):
                # Reconnect once if the RPyC pipe dropped after mt5-vnc restarted
                return getattr(self._get_client(force_reconnect=True), name)(*args, **kwargs)

        return _wrapped


if is_bridge_mode():
    mt5 = _MT5BridgeProxy(MT5_BRIDGE_HOST, MT5_BRIDGE_PORT)
else:
    import MetaTrader5 as mt5  # type: ignore[no-redef]
