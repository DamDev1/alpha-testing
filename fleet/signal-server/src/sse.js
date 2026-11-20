/**
 * Targeted per-user Server-Sent Events (SSE) hub.
 * Eliminates O(N^2) broadcast scans by routing copier_updated and trade_event frames
 * strictly to connections belonging to the owning copier userId (+ Admin monitors).
 */
export function createSseHub(options = {}) {
  const keepaliveMs = Math.max(5000, Number(options.keepaliveMs || 25000));
  const strategyThrottleMs = Math.max(250, Number(options.strategyThrottleMs || 1000));

  const userClients = new Map();
  const adminClients = new Set();
  const allClients = new Set();
  const lastStrategyEmit = new Map();

  function safeWrite(res, chunk) {
    if (res.writableEnded || res.destroyed) return false;
    try {
      res.write(chunk);
      return true;
    } catch {
      return false;
    }
  }

  function formatFrame(event) {
    return `data: ${JSON.stringify(event)}\n\n`;
  }

  const keepaliveTimer = setInterval(() => {
    for (const res of Array.from(allClients)) {
      if (!safeWrite(res, ': keepalive\n\n')) {
        removeClient(res);
      }
    }
  }, keepaliveMs);
  keepaliveTimer.unref?.();

  function removeClient(res) {
    allClients.delete(res);
    adminClients.delete(res);
    const uid = res._alphasyncUserId;
    if (uid) {
      const set = userClients.get(uid);
      if (set) {
        set.delete(res);
        if (set.size === 0) userClients.delete(uid);
      }
    }
  }

  function attachClient(req, res, { userId, role }) {
    const uid = String(userId || '').trim();
    const cleanRole = String(role || 'COPIER').toUpperCase();

    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    res._alphasyncUserId = uid;
    allClients.add(res);
    if (cleanRole === 'ADMIN') {
      adminClients.add(res);
    }
    if (uid) {
      let set = userClients.get(uid);
      if (!set) {
        set = new Set();
        userClients.set(uid, set);
      }
      set.add(res);
    }

    safeWrite(res, formatFrame({ type: 'connected', timestamp: Date.now() / 1000 }));

    const cleanup = () => removeClient(res);
    req.on('close', cleanup);
    res.on('error', cleanup);
  }

  function deliverEvent(target, event) {
    const frame = formatFrame(event);
    if (target === 'broadcast' || !target) {
      for (const res of Array.from(allClients)) {
        if (!safeWrite(res, frame)) removeClient(res);
      }
      return;
    }

    if (typeof target === 'string' && target.startsWith('strategy:')) {
      const sid = target.slice('strategy:'.length);
      const now = Date.now();
      const prev = lastStrategyEmit.get(sid) || 0;
      if (now - prev < strategyThrottleMs) return;
      lastStrategyEmit.set(sid, now);
      for (const res of Array.from(allClients)) {
        if (!safeWrite(res, frame)) removeClient(res);
      }
      return;
    }

    const uid = String(target).startsWith('user:') ? String(target).slice(5) : String(target);
    const recipients = new Set(adminClients);
    const owned = userClients.get(uid);
    if (owned) {
      for (const r of owned) recipients.add(r);
    }

    for (const res of recipients) {
      if (!safeWrite(res, frame)) removeClient(res);
    }
  }

  function getClientCount() {
    return allClients.size;
  }

  function close() {
    clearInterval(keepaliveTimer);
    for (const res of Array.from(allClients)) {
      try {
        res.end();
      } catch {
        // ignore close errors
      }
    }
    allClients.clear();
    adminClients.clear();
    userClients.clear();
  }

  return {
    attachClient,
    deliverEvent,
    getClientCount,
    close,
  };
}
