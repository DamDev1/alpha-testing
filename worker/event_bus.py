import queue
import threading
import time

_lock = threading.Lock()
_subscribers: set[queue.Queue] = set()


def subscribe() -> queue.Queue:
    """Register a new SSE subscriber queue and return it."""
    q: queue.Queue = queue.Queue(maxsize=100)
    with _lock:
        _subscribers.add(q)
    return q


def unsubscribe(q: queue.Queue) -> None:
    """Remove an SSE subscriber queue when its client disconnects."""
    with _lock:
        _subscribers.discard(q)


def broadcast(event_type: str, data: dict) -> None:
    """Broadcast an event non-blockingly to all connected SSE subscribers."""
    payload = {
        "type": event_type,
        "timestamp": time.time(),
        "data": data,
    }
    with _lock:
        targets = list(_subscribers)

    dead: list[queue.Queue] = []
    for q in targets:
        try:
            q.put_nowait(payload)
        except Exception:
            dead.append(q)

    if dead:
        with _lock:
            for q in dead:
                _subscribers.discard(q)

