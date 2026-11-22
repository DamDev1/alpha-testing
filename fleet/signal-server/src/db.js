import crypto from 'node:crypto';

function safeTokenEqual(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * MongoDB persistence bridge for the Signal Server.
 * Operates as a safe no-op stub when MONGODB_URI is not configured.
 */
export async function createDbBridge(options = {}) {
  const mongoUri = options.mongoUri?.trim() || '';
  const parsedPool = Number(options.maxPoolSize || 50);
  const maxPoolSize = Number.isFinite(parsedPool)
    ? Math.min(500, Math.max(10, Math.round(parsedPool)))
    : 50;

  if (!mongoUri) {
    return {
      isConnected: false,
      invalidateCopierCache() {},
      invalidateStrategyCache() {},
      async verifyMasterAuth(_strategyId, token, globalApiKey) {
        return Boolean(globalApiKey && safeTokenEqual(token, globalApiKey));
      },
      async verifyCopierAuth(_copierUserId, _login, token, globalApiKey) {
        return Boolean(globalApiKey && safeTokenEqual(token, globalApiKey));
      },
      async getCopierActiveSubscriptions() {
        return null;
      },
      async recordMasterHeartbeat() {},
      async recordCopierExecution() {},
      async recordCopierSnapshot() {},
      async close() {},
    };
  }

  const { MongoClient, ObjectId } = await import('mongodb');
  const client = new MongoClient(mongoUri, {
    maxPoolSize,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
  });
  await client.connect();
  const db = client.db();

  const toObjectIdIfValid = (val) => {
    if (!val) return val;
    if (val instanceof ObjectId) return val;
    const str = String(val).trim();
    return ObjectId.isValid(str) ? new ObjectId(str) : str;
  };

  const idCandidates = (val) => {
    const str = String(val || '').trim();
    if (!str) return [];
    return ObjectId.isValid(str) ? [str, new ObjectId(str)] : [str];
  };

  const subCache = new Map();
  const keyCache = new Map();
  const SUB_CACHE_TTL_MS = 5000;
  const KEY_CACHE_TTL_MS = 60000;

  return {
    isConnected: true,

    invalidateCopierCache(copierUserId, login) {
      const prefix = `${String(copierUserId || '').trim()}|${String(login || '').trim()}|`;
      for (const k of subCache.keys()) {
        if (k.startsWith(prefix)) subCache.delete(k);
      }
      for (const k of keyCache.keys()) {
        if (k.startsWith(`copier:${prefix}`)) keyCache.delete(k);
      }
    },

    invalidateStrategyCache(strategyId) {
      subCache.clear();
      keyCache.delete(`master:${String(strategyId || '').trim()}`);
    },

    async verifyMasterAuth(strategyId, token, globalApiKey) {
      if (!token) return false;
      if (globalApiKey && safeTokenEqual(token, globalApiKey)) return true;
      const sid = String(strategyId || '').trim();
      if (!sid) return false;

      const cacheKey = `master:${sid}`;
      const cached = keyCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return safeTokenEqual(token, cached.key);
      }

      const doc = await db.collection('strategies').findOne(
        { _id: { $in: idCandidates(sid) } },
        { projection: { fleetSyncKey: 1 } }
      );
      if (!doc?.fleetSyncKey) return false;
      keyCache.set(cacheKey, {
        key: String(doc.fleetSyncKey),
        expiresAt: Date.now() + KEY_CACHE_TTL_MS,
      });
      return safeTokenEqual(token, doc.fleetSyncKey);
    },

    async verifyCopierAuth(copierUserId, login, token, globalApiKey) {
      if (!token) return false;
      if (globalApiKey && safeTokenEqual(token, globalApiKey)) return true;

      const uid = String(copierUserId || '').trim();
      const loginClean = String(login || '').trim();
      if (uid && loginClean) {
        const cacheKey = `copier:${uid}|${loginClean}|`;
        const cached = keyCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          return safeTokenEqual(token, cached.key);
        }
        const doc = await db.collection('copieraccounts').findOne(
          { userId: { $in: idCandidates(uid) }, login: loginClean },
          { projection: { fleetSyncKey: 1 } }
        );
        if (doc?.fleetSyncKey) {
          keyCache.set(cacheKey, {
            key: String(doc.fleetSyncKey),
            expiresAt: Date.now() + KEY_CACHE_TTL_MS,
          });
          return safeTokenEqual(token, doc.fleetSyncKey);
        }
      }

      const byKey = await db.collection('copieraccounts').findOne(
        { fleetSyncKey: String(token) },
        { projection: { _id: 1 } }
      );
      return Boolean(byKey);
    },

    async getCopierActiveSubscriptions(copierUserId, login, server) {
      const uid = String(copierUserId || '').trim();
      const loginClean = String(login || '').trim();
      const serverClean = String(server || '').trim().toLowerCase();
      if (!uid || !loginClean) return null;

      const cacheKey = `${uid}|${loginClean}|${serverClean}`;
      const cached = subCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.subs;
      }

      const subs = await db
        .collection('subscriptions')
        .find({
          copierUserId: { $in: idCandidates(uid) },
          mt5Login: loginClean,
          status: 'ACTIVE',
          expiryDate: { $gt: new Date() },
        })
        .toArray();

      const filteredSubs = serverClean
        ? subs.filter((s) => String(s.mt5Server || '').trim().toLowerCase() === serverClean)
        : subs;

      const strategyIds = Array.from(
        new Set(filteredSubs.map((s) => String(s.strategyId)).filter(Boolean))
      );
      const strategyMap = new Map();
      if (strategyIds.length > 0) {
        const flatIds = strategyIds.flatMap((id) => idCandidates(id));
        const stratDocs = await db
          .collection('strategies')
          .find(
            { _id: { $in: flatIds } },
            { projection: { balance: 1, traderName: 1, strategyTitle: 1, verifiedStatus: 1 } }
          )
          .toArray();
        for (const st of stratDocs) {
          strategyMap.set(String(st._id), st);
        }
      }

      const normalized = filteredSubs
        .filter((s) => {
          const st = strategyMap.get(String(s.strategyId));
          return !st || st.verifiedStatus !== 'PAUSED';
        })
        .map((s) => {
          const st = strategyMap.get(String(s.strategyId));
          return {
            subscriptionId: String(s._id),
            strategyId: String(s.strategyId),
            strategyTitle: st?.strategyTitle || s.strategyTitle || 'Copied Strategy',
            traderName: st?.traderName || s.traderName || 'Master Trader',
            masterBalance: Number(st?.balance || 0),
            lotSizingMode: s.lotSizingMode || 'PROPORTIONAL',
            lotSize: Number(s.lotSize || 0.05),
            lotMultiplier: Number(s.lotMultiplier || 1.0),
            emergencyStopEquity: Number(s.emergencyStopEquity || 0),
            maxOpenTrades: Number(s.maxOpenTrades || 3),
            expiryDate: s.expiryDate ? new Date(s.expiryDate).toISOString() : undefined,
          };
        });

      subCache.set(cacheKey, {
        subs: normalized,
        expiresAt: Date.now() + SUB_CACHE_TTL_MS,
      });
      return normalized;
    },

    async recordMasterHeartbeat(strategyId, payload) {
      const sid = String(strategyId || '').trim();
      if (!sid) return;
      const update = {
        fleetStatus: 'RUNNING',
        fleetLastHeartbeatAt: new Date(),
        updatedAt: new Date(),
      };
      if (typeof payload.balance === 'number') update.balance = Number(payload.balance.toFixed(2));
      if (typeof payload.equity === 'number') update.equity = Number(payload.equity.toFixed(2));
      if (typeof payload.drawdownPercent === 'number') {
        update.drawdownPercent = Number(payload.drawdownPercent.toFixed(2));
      }
      if (typeof payload.gainPercent === 'number') {
        update.gainPercent = Number(payload.gainPercent.toFixed(2));
      }
      if (typeof payload.winRatePercent === 'number') {
        update.winRatePercent = Number(payload.winRatePercent.toFixed(2));
      }
      if (typeof payload.totalTrades === 'number') {
        update.totalTrades = Math.round(payload.totalTrades);
      }
      if (payload.lastTrade && typeof payload.lastTrade === 'object') {
        update.lastTrade = payload.lastTrade;
      }
      if (Array.isArray(payload.recentTrades)) {
        update.recentTrades = payload.recentTrades.slice(0, 50);
      }

      await db
        .collection('strategies')
        .updateOne({ _id: { $in: idCandidates(sid) } }, { $set: update });
    },

    async recordCopierExecution(report) {
      const now = new Date();
      const action = String(report.eventType || '').toUpperCase();
      const copierUserId = toObjectIdIfValid(report.copierUserId);
      const strategyId = toObjectIdIfValid(report.strategyId);
      const subscriptionId = report.subscriptionId
        ? toObjectIdIfValid(report.subscriptionId)
        : undefined;
      const masterTicket = Number(report.masterTicket || 0);
      const copierTicket = Number(report.copierTicket || 0);

      if (action === 'OPENED' && copierTicket > 0) {
        await db.collection('tradelogs').updateOne(
          {
            copierUserId: { $in: idCandidates(report.copierUserId) },
            copierTicket,
            status: 'OPEN',
          },
          {
            $setOnInsert: {
              ...(subscriptionId ? { subscriptionId } : {}),
              strategyId,
              copierUserId,
              symbol: String(report.symbol || '').toUpperCase().trim(),
              type: String(report.type || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY',
              lots: Number(report.lots || 0),
              openPrice: Number(report.openPrice || 0),
              masterTicket,
              copierTicket,
              openTime: report.openTime ? new Date(report.openTime) : now,
              stopLoss: Number(report.stopLoss || 0),
              takeProfit: Number(report.takeProfit || 0),
              status: 'OPEN',
              createdAt: now,
              updatedAt: now,
            },
          },
          { upsert: true }
        );
      } else if (action === 'MODIFIED' && copierTicket > 0) {
        await db.collection('tradelogs').updateMany(
          {
            copierUserId: { $in: idCandidates(report.copierUserId) },
            copierTicket,
            status: 'OPEN',
          },
          {
            $set: {
              stopLoss: Number(report.stopLoss || 0),
              takeProfit: Number(report.takeProfit || 0),
              updatedAt: now,
            },
          }
        );
      } else if (action === 'CLOSED' && copierTicket > 0) {
        const profit = Number(Number(report.profit || 0).toFixed(2));
        const res = await db.collection('tradelogs').updateMany(
          {
            copierUserId: { $in: idCandidates(report.copierUserId) },
            copierTicket,
            status: 'OPEN',
          },
          {
            $set: {
              status: 'CLOSED',
              closePrice: Number(report.closePrice || 0),
              closeTime: report.closeTime ? new Date(report.closeTime) : now,
              profit,
              realizedProfit: profit,
              updatedAt: now,
            },
          }
        );

        if (res.modifiedCount > 0 && subscriptionId && Number.isFinite(profit)) {
          await db.collection('subscriptions').updateOne(
            { _id: { $in: idCandidates(report.subscriptionId) } },
            { $inc: { cycleNetProfit: profit }, $set: { updatedAt: now } }
          );
        }
      }
    },

    async recordCopierSnapshot(snapshot) {
      const now = new Date();
      const copierUserId = toObjectIdIfValid(snapshot.copierUserId);
      const copierLogin = String(snapshot.login || snapshot.copierLogin || '').trim();
      if (!copierUserId || !copierLogin) return;

      const balance = Number(Number(snapshot.balance || 0).toFixed(2));
      const equity = Number(Number(snapshot.equity || 0).toFixed(2));
      const marginFree = Number(Number(snapshot.marginFree || 0).toFixed(2));
      const margin = Number(Number(snapshot.margin || 0).toFixed(2));
      const currency = String(snapshot.currency || 'USD').trim();
      const leverage = Number(snapshot.leverage || 500);
      const rawPositions = Array.isArray(snapshot.positions) ? snapshot.positions : [];
      const positions = rawPositions.map((pos) => {
        const parsedTime = pos.openTime ? new Date(pos.openTime) : now;
        return {
          ticket: Number(pos.ticket || 0),
          symbol: String(pos.symbol || ''),
          type: String(pos.type || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY',
          lots: Number(pos.lots || 0),
          openPrice: Number(pos.openPrice || 0),
          currentPrice: Number(pos.currentPrice || pos.openPrice || 0),
          floatingProfit: Number(Number(pos.floatingProfit || 0).toFixed(2)),
          isAlphaSync: Boolean(pos.isAlphaSync),
          comment: String(pos.comment || ''),
          magic: Number(pos.magic || 0),
          openTime: Number.isNaN(parsedTime.getTime()) ? now : parsedTime,
        };
      });

      await Promise.all([
        db.collection('copier_snapshots').updateOne(
          { copierUserId, copierLogin },
          {
            $set: {
              copierUserId,
              copierLogin,
              positions,
              balance,
              equity,
              marginFree,
              margin,
              currency,
              leverage,
              updatedAt: now,
            },
          },
          { upsert: true }
        ),
        db.collection('copieraccounts').updateOne(
          { userId: { $in: idCandidates(snapshot.copierUserId) }, login: copierLogin },
          {
            $set: {
              balance,
              equity,
              marginFree,
              margin,
              currency,
              leverage,
              status: 'ONLINE',
              fleetStatus: 'RUNNING',
              fleetLastHeartbeatAt: now,
              lastSyncTime: now,
              updatedAt: now,
            },
          }
        ),
        db.collection('subscriptions').updateMany(
          {
            copierUserId: { $in: idCandidates(snapshot.copierUserId) },
            mt5Login: copierLogin,
            status: 'ACTIVE',
          },
          {
            $set: {
              currentBalance: balance,
              currentEquity: equity,
              fleetStatus: 'RUNNING',
              updatedAt: now,
            },
          }
        ),
        db.collection('users').updateOne(
          {
            _id: { $in: idCandidates(snapshot.copierUserId) },
            'mt5Account.login': copierLogin,
          },
          {
            $set: {
              'mt5Account.balance': balance,
              'mt5Account.equity': equity,
              'mt5Account.marginFree': marginFree,
              'mt5Account.margin': margin,
              'mt5Account.currency': currency,
              'mt5Account.leverage': leverage,
            },
          }
        ),
      ]);
    },

    async close() {
      await client.close();
    },
  };
}
