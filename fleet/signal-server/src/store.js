import { EventEmitter } from 'node:events';

/**
 * Dual-backend Signal Server state & pub/sub store.
 * Uses Redis (`ioredis`) when `redisUrl` is provided, and falls back transparently
 * to an in-memory store for single-node dev or offline tests.
 */
export async function createSignalStore(options = {}) {
  const redisUrl = options.redisUrl?.trim() || '';
  const maxSignalsPerStrategy = Math.max(50, Number(options.maxSignalsPerStrategy || 500));
  const commandTtlSec = Math.max(15, Number(options.commandTtlSec || 60));

  const localBus = new EventEmitter();
  localBus.setMaxListeners(1000);

  if (redisUrl) {
    const { default: Redis } = await import('ioredis');
    const cmd = new Redis(redisUrl, { maxRetriesPerRequest: 3, enableReadyCheck: true });
    const sub = new Redis(redisUrl, { maxRetriesPerRequest: 3, enableReadyCheck: true });

    const SSE_CHANNEL = 'alphasync:sse:events';
    const CMDRES_CHANNEL_PREFIX = 'alphasync:cmdres:';

    await sub.subscribe(SSE_CHANNEL);
    sub.on('psubscribe', () => {});
    sub.on('message', (channel, message) => {
      if (channel === SSE_CHANNEL) {
        try {
          const parsed = JSON.parse(message);
          localBus.emit('sse', parsed);
        } catch {
          // ignore malformed pub/sub message
        }
      }
    });

    await sub.psubscribe(`${CMDRES_CHANNEL_PREFIX}*`);
    sub.on('pmessage', (_pattern, channel, message) => {
      if (channel.startsWith(CMDRES_CHANNEL_PREFIX)) {
        const commandId = channel.slice(CMDRES_CHANNEL_PREFIX.length);
        try {
          const parsed = JSON.parse(message);
          localBus.emit(`cmdres:${commandId}`, parsed);
        } catch {
          // ignore malformed payload
        }
      }
    });

    return {
      mode: 'redis',

      async appendSignal(strategyId, signalInput) {
        const sid = String(strategyId).trim();
        const seq = await cmd.incr(`alphasync:seq:${sid}`);
        const signal = {
          ...signalInput,
          strategyId: sid,
          seq,
          createdAt: signalInput.createdAt || new Date().toISOString(),
        };
        const key = `alphasync:signals:${sid}`;
        await cmd.zadd(key, seq, JSON.stringify(signal));
        if (seq > maxSignalsPerStrategy) {
          await cmd.zremrangebyscore(key, 0, seq - maxSignalsPerStrategy);
        }
        await cmd.expire(key, 86400);
        return { seq, signal };
      },

      async getSignalsSince(strategyId, sinceSeq) {
        const sid = String(strategyId).trim();
        const minSeq = Math.max(0, Number(sinceSeq || 0)) + 1;
        const [rawList, latestRaw] = await Promise.all([
          cmd.zrangebyscore(`alphasync:signals:${sid}`, minSeq, '+inf'),
          cmd.get(`alphasync:seq:${sid}`),
        ]);
        const signals = [];
        for (const item of rawList) {
          try {
            signals.push(JSON.parse(item));
          } catch {
            // skip malformed entry
          }
        }
        return {
          signals,
          latestSeq: Number(latestRaw || 0),
        };
      },

      async getCurrentSeq(strategyId) {
        const val = await cmd.get(`alphasync:seq:${String(strategyId).trim()}`);
        return Number(val || 0);
      },

      async setStrategyState(strategyId, statePatch) {
        const sid = String(strategyId).trim();
        const key = `alphasync:strategy:${sid}`;
        const existingRaw = await cmd.get(key);
        const existing = existingRaw ? JSON.parse(existingRaw) : {};
        const merged = { ...existing, ...statePatch, updatedAt: new Date().toISOString() };
        await cmd.set(key, JSON.stringify(merged), 'EX', 86400);
        return merged;
      },

      async getStrategyState(strategyId) {
        const raw = await cmd.get(`alphasync:strategy:${String(strategyId).trim()}`);
        return raw ? JSON.parse(raw) : null;
      },

      async setCopierConfig(accountKey, config) {
        const key = `alphasync:copiercfg:${String(accountKey).trim()}`;
        const payload = { ...config, updatedAt: new Date().toISOString() };
        await cmd.set(key, JSON.stringify(payload), 'EX', 3600);
      },

      async getCopierConfig(accountKey) {
        const raw = await cmd.get(`alphasync:copiercfg:${String(accountKey).trim()}`);
        return raw ? JSON.parse(raw) : null;
      },

      async enqueueCommand(accountKey, command) {
        const key = `alphasync:cmdq:${String(accountKey).trim()}`;
        await cmd.rpush(key, JSON.stringify(command));
        await cmd.expire(key, commandTtlSec);
      },

      async popCommands(accountKey) {
        const key = `alphasync:cmdq:${String(accountKey).trim()}`;
        const tx = cmd.multi();
        tx.lrange(key, 0, -1);
        tx.del(key);
        const res = await tx.exec();
        const rawItems = Array.isArray(res?.[0]?.[1]) ? res[0][1] : [];
        const commands = [];
        for (const item of rawItems) {
          try {
            commands.push(JSON.parse(item));
          } catch {
            // ignore malformed
          }
        }
        return commands;
      },

      async resolveCommand(commandId, result) {
        const id = String(commandId).trim();
        const serialized = JSON.stringify(result);
        await cmd.set(`alphasync:cmdres:${id}`, serialized, 'EX', commandTtlSec);
        await cmd.publish(`${CMDRES_CHANNEL_PREFIX}${id}`, serialized);
        localBus.emit(`cmdres:${id}`, result);
      },

      async waitForCommandResult(commandId, timeoutMs = 4000) {
        const id = String(commandId).trim();
        const existing = await cmd.get(`alphasync:cmdres:${id}`);
        if (existing) {
          try {
            return JSON.parse(existing);
          } catch {
            // fall through
          }
        }
        return new Promise((resolve) => {
          let settled = false;
          const finish = (val) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            localBus.removeListener(`cmdres:${id}`, finish);
            resolve(val);
          };
          const timer = setTimeout(() => finish(null), timeoutMs);
          localBus.once(`cmdres:${id}`, finish);
        });
      },

      async publishSseEvent(target, eventPayload) {
        await cmd.publish(SSE_CHANNEL, JSON.stringify({ target, event: eventPayload }));
      },

      onSseEvent(handler) {
        localBus.on('sse', handler);
        return () => localBus.removeListener('sse', handler);
      },

      async close() {
        localBus.removeAllListeners();
        await Promise.allSettled([sub.quit(), cmd.quit()]);
      },
    };
  }

  // In-memory store fallback (single-node dev & automated tests)
  const seqMap = new Map();
  const signalRingMap = new Map();
  const strategyStateMap = new Map();
  const copierConfigMap = new Map();
  const commandQueueMap = new Map();
  const commandResultMap = new Map();

  return {
    mode: 'memory',

    async appendSignal(strategyId, signalInput) {
      const sid = String(strategyId).trim();
      const seq = (seqMap.get(sid) || 0) + 1;
      seqMap.set(sid, seq);
      const signal = {
        ...signalInput,
        strategyId: sid,
        seq,
        createdAt: signalInput.createdAt || new Date().toISOString(),
      };
      const ring = signalRingMap.get(sid) || [];
      ring.push(signal);
      if (ring.length > maxSignalsPerStrategy) {
        ring.splice(0, ring.length - maxSignalsPerStrategy);
      }
      signalRingMap.set(sid, ring);
      return { seq, signal };
    },

    async getSignalsSince(strategyId, sinceSeq) {
      const sid = String(strategyId).trim();
      const minSeq = Math.max(0, Number(sinceSeq || 0));
      const ring = signalRingMap.get(sid) || [];
      return {
        signals: ring.filter((s) => s.seq > minSeq),
        latestSeq: seqMap.get(sid) || 0,
      };
    },

    async getCurrentSeq(strategyId) {
      return seqMap.get(String(strategyId).trim()) || 0;
    },

    async setStrategyState(strategyId, statePatch) {
      const sid = String(strategyId).trim();
      const existing = strategyStateMap.get(sid) || {};
      const merged = { ...existing, ...statePatch, updatedAt: new Date().toISOString() };
      strategyStateMap.set(sid, merged);
      return merged;
    },

    async getStrategyState(strategyId) {
      return strategyStateMap.get(String(strategyId).trim()) || null;
    },

    async setCopierConfig(accountKey, config) {
      copierConfigMap.set(String(accountKey).trim(), {
        ...config,
        updatedAt: new Date().toISOString(),
      });
    },

    async getCopierConfig(accountKey) {
      return copierConfigMap.get(String(accountKey).trim()) || null;
    },

    async enqueueCommand(accountKey, command) {
      const key = String(accountKey).trim();
      const q = commandQueueMap.get(key) || [];
      q.push(command);
      commandQueueMap.set(key, q);
    },

    async popCommands(accountKey) {
      const key = String(accountKey).trim();
      const q = commandQueueMap.get(key) || [];
      commandQueueMap.delete(key);
      return q;
    },

    async resolveCommand(commandId, result) {
      const id = String(commandId).trim();
      commandResultMap.set(id, { result, expiresAt: Date.now() + commandTtlSec * 1000 });
      localBus.emit(`cmdres:${id}`, result);
    },

    async waitForCommandResult(commandId, timeoutMs = 4000) {
      const id = String(commandId).trim();
      const existing = commandResultMap.get(id);
      if (existing && existing.expiresAt > Date.now()) {
        return existing.result;
      }
      return new Promise((resolve) => {
        let settled = false;
        const finish = (val) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          localBus.removeListener(`cmdres:${id}`, finish);
          resolve(val);
        };
        const timer = setTimeout(() => finish(null), timeoutMs);
        localBus.once(`cmdres:${id}`, finish);
      });
    },

    async publishSseEvent(target, eventPayload) {
      setImmediate(() => {
        localBus.emit('sse', { target, event: eventPayload });
      });
    },

    onSseEvent(handler) {
      localBus.on('sse', handler);
      return () => localBus.removeListener('sse', handler);
    },

    async close() {
      localBus.removeAllListeners();
      signalRingMap.clear();
      strategyStateMap.clear();
      copierConfigMap.clear();
      commandQueueMap.clear();
      commandResultMap.clear();
    },
  };
}
