import http from 'node:http';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createSignalStore } from './store.js';
import { createDbBridge } from './db.js';
import { createSseHub } from './sse.js';

const MAX_BODY_BYTES = 1024 * 1024;

function extractBearerToken(req) {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  const xKey = req.headers['x-sync-key'] || req.headers['x-api-key'];
  if (typeof xKey === 'string') return xKey.trim();
  return '';
}

function safeEqual(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      throw new Error('Payload too large');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function formatIsoSpace(tsInput) {
  if (!tsInput) return new Date().toISOString().replace('T', ' ').slice(0, 19);
  const d = typeof tsInput === 'number' ? new Date(tsInput) : new Date(tsInput);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().replace('T', ' ').slice(0, 19);
  return d.toISOString().replace('T', ' ').slice(0, 19);
}

function normalizePositionsForClient(positions, copierLogin) {
  if (!Array.isArray(positions)) return [];
  const cleanLogin = String(copierLogin || '').trim();
  return positions.map((pos) => {
    const ticket = Number(pos.ticket || 0);
    const openPrice = Number(pos.openPrice || 0);
    const isAlphaSync = Boolean(pos.isAlphaSync);
    return {
      id: String(ticket),
      ticket,
      copierLogin: cleanLogin,
      symbol: String(pos.symbol || ''),
      type: String(pos.type || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY',
      lots: Number(pos.lots || 0),
      openPrice,
      currentPrice: Number(pos.currentPrice || openPrice),
      floatingProfit: Number(Number(pos.floatingProfit || 0).toFixed(2)),
      isAlphaSync,
      source: isAlphaSync ? 'ALPHASYNC' : 'MANUAL',
      traderName: pos.traderName || (isAlphaSync ? 'Master Trader' : 'Personal Manual Trade'),
      magic: Number(pos.magic || 0),
      comment: String(pos.comment || ''),
      openTime: formatIsoSpace(pos.openTime),
    };
  });
}

function parseSinceSeqParam(raw) {
  const map = new Map();
  if (!raw) return map;
  for (const part of String(raw).split(',')) {
    const [sid, seqStr] = part.split(':');
    if (sid && seqStr !== undefined) {
      const n = Number(seqStr);
      if (Number.isFinite(n) && n >= 0) {
        map.set(sid.trim(), Math.floor(n));
      }
    }
  }
  return map;
}

export async function createSignalServer(config = {}) {
  const apiKey =
    config.apiKey ??
    process.env.FLEET_API_KEY?.trim() ??
    process.env.WORKER_API_KEY?.trim() ??
    '';

  const store = await createSignalStore({
    redisUrl: config.redisUrl ?? process.env.REDIS_URL,
    maxSignalsPerStrategy: config.maxSignalsPerStrategy ?? process.env.MAX_SIGNALS_PER_STRATEGY,
    commandTtlSec: config.commandTtlSec ?? process.env.COMMAND_TTL_SEC,
  });

  const db = await createDbBridge({
    mongoUri: config.mongoUri ?? process.env.MONGODB_URI,
    maxPoolSize: config.maxPoolSize ?? process.env.MONGODB_MAX_POOL_SIZE,
  });

  const sseHub = createSseHub();
  const unsubSse = store.onSseEvent(({ target, event }) => {
    sseHub.deliverEvent(target, event);
  });

  const startedAt = Date.now();

  const isGlobalAuthorized = (req) => {
    if (!apiKey) return true;
    const token = extractBearerToken(req);
    return safeEqual(token, apiKey);
  };

  const server = http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = reqUrl.pathname;
    const method = (req.method || 'GET').toUpperCase();

    try {
      if (method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, {
          ok: true,
          service: 'alphasync-signal-server',
          mode: store.mode,
          dbConnected: db.isConnected,
          sseClients: sseHub.getClientCount(),
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        });
      }

      // Targeted SSE stream consumed by Next.js /api/events
      if (method === 'GET' && pathname === '/events') {
        if (!isGlobalAuthorized(req)) {
          return sendJson(res, 401, { error: 'Unauthorized' });
        }
        const userId = reqUrl.searchParams.get('userId') || '';
        const role = reqUrl.searchParams.get('role') || 'COPIER';
        sseHub.attachClient(req, res, { userId, role });
        return;
      }

      // Master EA -> broadcast trade OPEN / MODIFY / CLOSE signal
      if (method === 'POST' && pathname === '/ea/master/signal') {
        const body = await readJsonBody(req);
        const strategyId = String(body.strategyId || '').trim();
        const action = String(body.action || '').toUpperCase().trim();
        const symbol = String(body.symbol || '').toUpperCase().trim();
        const masterTicket = Number(body.masterTicket || 0);
        const type = String(body.type || 'BUY').toUpperCase().trim();

        if (!strategyId || !['OPEN', 'MODIFY', 'CLOSE'].includes(action) || !masterTicket) {
          return sendJson(res, 400, {
            error: 'strategyId, masterTicket, and valid action (OPEN|MODIFY|CLOSE) are required.',
          });
        }

        const token = extractBearerToken(req);
        const allowed = await db.verifyMasterAuth(strategyId, token, apiKey);
        if (apiKey && !allowed) {
          return sendJson(res, 401, { error: 'Unauthorized master EA sync key' });
        }

        const { seq, signal } = await store.appendSignal(strategyId, {
          action,
          masterTicket,
          symbol,
          type: type === 'SELL' ? 'SELL' : 'BUY',
          lots: Number(body.lots || 0),
          openPrice: Number(body.openPrice || 0),
          closePrice: Number(body.closePrice || 0),
          stopLoss: Number(body.stopLoss || 0),
          takeProfit: Number(body.takeProfit || 0),
          masterBalance: Number(body.masterBalance || 0),
          masterEquity: Number(body.masterEquity || 0),
          profit: Number(body.profit || 0),
          comment: body.comment ? String(body.comment) : '',
        });

        await store.setStrategyState(strategyId, {
          lastSeq: seq,
          ...(typeof body.masterBalance === 'number' ? { balance: body.masterBalance } : {}),
          ...(typeof body.masterEquity === 'number' ? { equity: body.masterEquity } : {}),
        });

        return sendJson(res, 200, {
          ok: true,
          strategyId,
          seq,
          signal,
        });
      }

      // Master EA -> live equity/balance/trade stats heartbeat
      if (method === 'POST' && pathname === '/ea/master/heartbeat') {
        const body = await readJsonBody(req);
        const strategyId = String(body.strategyId || '').trim();
        if (!strategyId) {
          return sendJson(res, 400, { error: 'strategyId is required.' });
        }

        const token = extractBearerToken(req);
        const allowed = await db.verifyMasterAuth(strategyId, token, apiKey);
        if (apiKey && !allowed) {
          return sendJson(res, 401, { error: 'Unauthorized master EA sync key' });
        }

        await store.setStrategyState(strategyId, {
          balance: body.balance,
          equity: body.equity,
          drawdownPercent: body.drawdownPercent,
          gainPercent: body.gainPercent,
          winRatePercent: body.winRatePercent,
          totalTrades: body.totalTrades,
          lastHeartbeatAt: new Date().toISOString(),
        });

        await db.recordMasterHeartbeat(strategyId, body);

        await store.publishSseEvent(`strategy:${strategyId}`, {
          type: 'strategy_updated',
          timestamp: Date.now() / 1000,
          data: {
            strategyId,
            ...(typeof body.balance === 'number' ? { balance: body.balance } : {}),
            ...(typeof body.equity === 'number' ? { equity: body.equity } : {}),
            ...(typeof body.initialBalance === 'number'
              ? { initialBalance: body.initialBalance }
              : {}),
            ...(typeof body.gainPercent === 'number' ? { gainPercent: body.gainPercent } : {}),
            ...(typeof body.drawdownPercent === 'number'
              ? { drawdownPercent: body.drawdownPercent }
              : {}),
            ...(typeof body.winRatePercent === 'number'
              ? { winRatePercent: body.winRatePercent }
              : {}),
            ...(typeof body.totalTrades === 'number' ? { totalTrades: body.totalTrades } : {}),
            ...(body.lastTrade ? { lastTrade: body.lastTrade } : {}),
            ...(Array.isArray(body.recentTrades) ? { recentTrades: body.recentTrades } : {}),
          },
        });

        return sendJson(res, 200, { ok: true, strategyId });
      }

      // Copier EA -> 250ms sequence poll for new signals, active subscriptions, & queued commands
      if (method === 'GET' && pathname === '/ea/copier/poll') {
        const accountKey = (reqUrl.searchParams.get('accountKey') || '').trim();
        const copierUserId = (reqUrl.searchParams.get('copierUserId') || '').trim();
        const login = (reqUrl.searchParams.get('login') || '').trim();
        const serverName = (reqUrl.searchParams.get('server') || '').trim();
        const fallbackStratIds = (reqUrl.searchParams.get('strategyIds') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const sinceMap = parseSinceSeqParam(reqUrl.searchParams.get('sinceSeq'));

        const token = extractBearerToken(req);
        const allowed = await db.verifyCopierAuth(copierUserId, login, token, apiKey);
        if (apiKey && !allowed) {
          return sendJson(res, 401, { error: 'Unauthorized copier EA sync key' });
        }

        // Resolve active subscriptions (synced cache -> MongoDB -> fallback strategyIds)
        let subscriptions = [];
        if (accountKey) {
          const cachedCfg = await store.getCopierConfig(accountKey);
          if (cachedCfg && Array.isArray(cachedCfg.subscriptions)) {
            subscriptions = cachedCfg.subscriptions;
          }
        }
        if (subscriptions.length === 0 && db.isConnected && copierUserId && login) {
          const dbSubs = await db.getCopierActiveSubscriptions(copierUserId, login, serverName);
          if (Array.isArray(dbSubs)) {
            subscriptions = dbSubs;
          }
        }
        if (subscriptions.length === 0 && fallbackStratIds.length > 0) {
          subscriptions = fallbackStratIds.map((sid) => ({
            subscriptionId: '',
            strategyId: sid,
            strategyTitle: 'Strategy',
            traderName: 'Master Trader',
            masterBalance: 0,
            lotSizingMode: 'PROPORTIONAL',
            lotSize: 0.05,
            lotMultiplier: 1.0,
            emergencyStopEquity: 0,
            maxOpenTrades: 5,
          }));
        }

        // Enrich subscriptions with freshest cached masterBalance and collect delta signals
        const signals = [];
        const seqMap = {};

        await Promise.all(
          subscriptions.map(async (sub) => {
            const sid = String(sub.strategyId);
            const [stratState, delta] = await Promise.all([
              store.getStrategyState(sid),
              store.getSignalsSince(sid, sinceMap.get(sid) || 0),
            ]);
            if (stratState && typeof stratState.balance === 'number' && stratState.balance > 0) {
              sub.masterBalance = stratState.balance;
            }
            seqMap[sid] = delta.latestSeq;
            for (const sig of delta.signals) {
              signals.push(sig);
            }
          })
        );

        signals.sort((a, b) => Number(a.seq) - Number(b.seq));

        const commands = accountKey ? await store.popCommands(accountKey) : [];

        return sendJson(res, 200, {
          ok: true,
          serverTime: new Date().toISOString(),
          subscriptions,
          signals,
          commands,
          seqMap,
        });
      }

      // Copier EA -> trade execution reports, snapshots, and command completions
      if (method === 'POST' && pathname === '/ea/copier/report') {
        const body = await readJsonBody(req);
        const copierUserId = String(body.copierUserId || '').trim();
        const login = String(body.login || body.copierLogin || '').trim();
        const eventType = String(body.eventType || 'SNAPSHOT').toUpperCase().trim();

        const token = extractBearerToken(req);
        const allowed = await db.verifyCopierAuth(copierUserId, login, token, apiKey);
        if (apiKey && !allowed) {
          return sendJson(res, 401, { error: 'Unauthorized copier EA sync key' });
        }

        if (eventType === 'COMMAND_RESULT' && body.commandId) {
          await store.resolveCommand(String(body.commandId), {
            success: Boolean(body.success ?? true),
            closed: Array.isArray(body.closed) ? body.closed : [],
            failed: Array.isArray(body.failed) ? body.failed : [],
            error: body.error ? String(body.error) : undefined,
          });
        }

        if (['OPENED', 'MODIFIED', 'CLOSED'].includes(eventType)) {
          await db.recordCopierExecution({ ...body, eventType });

          if (copierUserId) {
            const mappedAction =
              eventType === 'OPENED'
                ? 'OPEN'
                : eventType === 'MODIFIED'
                ? 'MODIFY'
                : 'CLOSED';

            await store.publishSseEvent(`user:${copierUserId}`, {
              type: 'trade_event',
              timestamp: Date.now() / 1000,
              data: {
                copierUserId,
                copierLogin: login,
                strategyId: body.strategyId ? String(body.strategyId) : '',
                symbol: String(body.symbol || ''),
                type: String(body.type || 'BUY'),
                lots: Number(body.lots || 0),
                profit: Number(body.profit || 0),
                copierTicket: Number(body.copierTicket || 0),
                masterTicket: Number(body.masterTicket || 0),
                action: mappedAction,
              },
            });
          }
        }

        if (eventType === 'SNAPSHOT' || body.snapshot) {
          const snap = body.snapshot && typeof body.snapshot === 'object' ? body.snapshot : body;
          const snapLogin = String(snap.login || snap.copierLogin || login || '').trim();
          const snapUid = String(snap.copierUserId || copierUserId || '').trim();

          await db.recordCopierSnapshot({
            ...snap,
            copierUserId: snapUid,
            login: snapLogin,
          });

          if (snapUid) {
            const ssePositions = normalizePositionsForClient(snap.positions, snapLogin);
            await store.publishSseEvent(`user:${snapUid}`, {
              type: 'copier_updated',
              timestamp: Date.now() / 1000,
              data: {
                copierUserId: snapUid,
                copierLogin: snapLogin,
                balance: Number(snap.balance || 0),
                equity: Number(snap.equity || 0),
                positions: ssePositions,
              },
            });
          }
        }

        return sendJson(res, 200, { ok: true, eventType });
      }

      // Next.js -> queue urgent manual close command to a Copier EA
      if (method === 'POST' && pathname === '/api/copier/command') {
        if (!isGlobalAuthorized(req)) {
          return sendJson(res, 401, { error: 'Unauthorized' });
        }
        const body = await readJsonBody(req);
        const accountKey = String(body.accountKey || '').trim();
        const copierUserId = String(body.copierUserId || '').trim();
        const action = String(body.action || '').toUpperCase().trim();

        if (!accountKey || !['CLOSE_TICKET', 'CLOSE_ALL', 'CLOSE_STRATEGY'].includes(action)) {
          return sendJson(res, 400, {
            error: 'accountKey and valid action (CLOSE_TICKET|CLOSE_ALL|CLOSE_STRATEGY) are required.',
          });
        }

        const strategyId = String(body.strategyId || '').trim();
        const subscriptionId = String(body.subscriptionId || '').trim();
        const tickets = Array.isArray(body.tickets)
          ? body.tickets.map((t) => Math.trunc(Number(t))).filter((t) => Number.isFinite(t) && t > 0)
          : [];

        if (action === 'CLOSE_STRATEGY' && !strategyId && tickets.length === 0) {
          return sendJson(res, 400, {
            error: 'CLOSE_STRATEGY requires a strategyId or at least one ticket.',
          });
        }

        const commandId = `cmd_${crypto.randomBytes(8).toString('hex')}`;
        await store.enqueueCommand(accountKey, {
          commandId,
          copierUserId,
          action,
          ...(body.ticket !== undefined ? { ticket: Number(body.ticket) } : {}),
          ...(action === 'CLOSE_STRATEGY'
            ? { strategyId, subscriptionId, ticketsCsv: tickets.join(',') }
            : {}),
          createdAt: new Date().toISOString(),
        });

        const waitMs = Math.min(8000, Math.max(0, Number(body.waitMs ?? 4000)));
        const result = waitMs > 0 ? await store.waitForCommandResult(commandId, waitMs) : null;

        return sendJson(res, 200, {
          ok: true,
          commandId,
          executed: Boolean(result),
          queued: !result,
          result,
        });
      }

      // Next.js -> immediate risk/subscription sync push
      if (method === 'POST' && pathname === '/api/fleet/sync-config') {
        if (!isGlobalAuthorized(req)) {
          return sendJson(res, 401, { error: 'Unauthorized' });
        }
        const body = await readJsonBody(req);
        const accountKey = String(body.accountKey || '').trim();
        const copierUserId = String(body.copierUserId || '').trim();
        const login = String(body.login || '').trim();
        const serverName = String(body.server || '').trim();

        if (!accountKey) {
          return sendJson(res, 400, { error: 'accountKey is required.' });
        }

        db.invalidateCopierCache(copierUserId, login);
        await store.setCopierConfig(accountKey, {
          copierUserId,
          login,
          server: serverName,
          subscriptions: Array.isArray(body.subscriptions) ? body.subscriptions : [],
        });

        return sendJson(res, 200, { ok: true, accountKey });
      }

      return sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error';
      return sendJson(res, 500, { error: message });
    }
  });

  async function start(port = Number(process.env.PORT || 8010), host = process.env.HOST || '0.0.0.0') {
    await new Promise((resolve) => {
      server.listen(port, host, resolve);
    });
    const addr = server.address();
    return {
      port: typeof addr === 'object' && addr ? addr.port : port,
      host,
    };
  }

  async function stop() {
    unsubSse();
    sseHub.close();
    await new Promise((resolve) => server.close(resolve));
    await Promise.allSettled([store.close(), db.close()]);
  }

  return {
    server,
    store,
    db,
    sseHub,
    start,
    stop,
  };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  createSignalServer()
    .then(async (srv) => {
      const { port, host } = await srv.start();
      console.log(
        `AlphaSync Signal Server listening on http://${host}:${port} (store=${srv.store.mode}, db=${srv.db.isConnected})`
      );
      const shutdown = async () => {
        await srv.stop();
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start Signal Server:', err);
      process.exit(1);
    });
}
