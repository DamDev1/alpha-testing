import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import CopierAccount from '@/models/CopierAccount';
import Subscription from '@/models/Subscription';
import TradeLog from '@/models/TradeLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { encryptPassword, decryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';
import {
  buildFleetAccountKey,
  deprovisionCopierContainerIfIdle,
  generateFleetSyncKey,
  getRunningFleetAccountKeys,
  isFleetExecutionEnabled,
  provisionCopierContainer,
  syncFleetCopierConfig,
} from '@/lib/fleet';
import mongoose from 'mongoose';
import {
  ClosedTrade,
  CopierSnapshotDoc,
  OpenTradePosition,
  PopulatedStrategySummary,
} from '@/types';
import { ITradeLog } from '@/models/TradeLog';

type PopulatedTradeLog = Omit<ITradeLog, 'strategyId'> & {
  strategyId?: PopulatedStrategySummary | null;
};

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function handleGET(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 });
    }

    await connectToDatabase();

    const account = await CopierAccount.findOne({
      _id: id,
      userId: decoded.userId,
    }).lean();

    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    // 1. Fetch connected strategy/subscription info (supports multiple active agents sharing 1 MT5 account)
    const requestedSubId = req.nextUrl.searchParams.get('subscriptionId')?.trim() || '';
    const activeSubsOnAccount = await Subscription.find({
      copierUserId: decoded.userId,
      status: 'ACTIVE',
      mt5Login: account.login,
      mt5Server: account.server,
    })
      .sort({ createdAt: 1 })
      .populate('strategyId', 'traderName strategyTitle balance gainPercent monthlyPrice')
      .lean();

    const formatConnectedTrader = (sub: (typeof activeSubsOnAccount)[number]) => {
      const stratSummary = sub.strategyId as unknown as PopulatedStrategySummary | null;
      return {
        subscriptionId: String(sub._id),
        strategyId: String(stratSummary?._id || sub.strategyId),
        traderName: stratSummary?.traderName || sub.traderName,
        strategyTitle: stratSummary?.strategyTitle || sub.strategyTitle,
        lotSizingMode: sub.lotSizingMode || 'PROPORTIONAL',
        lotMultiplier: sub.lotMultiplier || 1.0,
        lotSize: sub.lotSize || 0.05,
        emergencyStopEquity: sub.emergencyStopEquity ?? 0,
        maxOpenTrades: sub.maxOpenTrades || 3,
        expiryDate: sub.expiryDate,
      };
    };

    const connectedTraders = activeSubsOnAccount.map(formatConnectedTrader);

    let linkedSub =
      (requestedSubId
        ? activeSubsOnAccount.find((s) => String(s._id) === requestedSubId)
        : null) ||
      (account.connectedSubscriptionId
        ? activeSubsOnAccount.find(
            (s) => String(s._id) === String(account.connectedSubscriptionId)
          )
        : null) ||
      activeSubsOnAccount[0] ||
      null;

    if (!linkedSub && account.connectedSubscriptionId) {
      const fallbackSub = await Subscription.findById(account.connectedSubscriptionId)
        .populate('strategyId', 'traderName strategyTitle balance gainPercent monthlyPrice')
        .lean();
      if (fallbackSub && fallbackSub.status === 'ACTIVE') {
        linkedSub = fallbackSub;
      }
    }

    const connectedTrader = linkedSub ? formatConnectedTrader(linkedSub) : null;

    // 2. Fetch live metrics from snapshot
    let snapshot: CopierSnapshotDoc | null = null;
    try {
      const snapshotCollection =
        mongoose.connection.db?.collection<CopierSnapshotDoc>('copier_snapshots');
      snapshot =
        (await snapshotCollection?.findOne({
          copierUserId: new mongoose.Types.ObjectId(decoded.userId),
          copierLogin: String(account.login),
        })) || null;
      if (!snapshot) {
        snapshot =
          (await snapshotCollection?.findOne({
            copierUserId: new mongoose.Types.ObjectId(decoded.userId),
            $or: [{ copierLogin: { $exists: false } }, { copierLogin: String(account.login) }],
          })) || null;
      }
    } catch {
      // ignore
    }

    let balance = snapshot?.balance ?? account.balance ?? 0;
    let equity = snapshot?.equity ?? account.equity ?? 0;
    let marginFree = snapshot?.marginFree ?? account.marginFree ?? 0;
    const margin = snapshot?.margin ?? account.margin ?? 0;
    let leverage = account.leverage || 500;
    let currency = account.currency || 'USD';
    let brokerRecentTrades: ClosedTrade[] = [];

    const isRefresh = req.nextUrl.searchParams.get('refresh') === 'true';

    // If balance is 0 or manual refresh requested, query live broker data directly
    if ((balance === 0 || isRefresh) && account.encryptedPassword && account.iv && account.tag) {
      try {
        const plainPass = decryptPassword(account.encryptedPassword, account.iv, account.tag);
        const live = await verifyRealMT5Credentials(account.server, account.login, plainPass);
        if (live && live.success && typeof live.balance === 'number') {
          balance = live.balance;
          equity = live.equity ?? live.balance;
          marginFree = live.equity ?? live.balance;
          leverage = live.leverage || leverage;
          currency = live.currency || currency;
          brokerRecentTrades = live.recentTrades || [];

          // Save to CopierAccount
          await CopierAccount.findByIdAndUpdate(account._id, {
            balance: live.balance,
            equity: live.equity,
            marginFree: live.equity,
            currency,
            leverage,
            lastSyncTime: new Date(),
          });

          // Save to copier_snapshots
          const snapshotCol = mongoose.connection.db?.collection('copier_snapshots');
          await snapshotCol?.updateOne(
            { copierUserId: new mongoose.Types.ObjectId(decoded.userId), copierLogin: String(account.login) },
            {
              $set: {
                copierUserId: new mongoose.Types.ObjectId(decoded.userId),
                copierLogin: String(account.login),
                balance: live.balance,
                equity: live.equity,
                marginFree: live.equity,
                margin: 0,
                currency,
                leverage,
                updatedAt: new Date(),
              }
            },
            { upsert: true }
          );

          // Update User.mt5Account
          await User.findByIdAndUpdate(decoded.userId, {
            'mt5Account.balance': live.balance,
            'mt5Account.equity': live.equity,
            'mt5Account.currency': currency,
            'mt5Account.leverage': leverage,
          });
        }
      } catch {
        // fallback to default
      }
    }

    // 3. Format open positions (AlphaSync + manual)
    const positions: OpenTradePosition[] = [];
    if (snapshot && Array.isArray(snapshot.positions)) {
      for (const pos of snapshot.positions) {
        positions.push({
          id: String(pos.ticket),
          ticket: pos.ticket,
          symbol: pos.symbol,
          type: pos.type,
          lots: pos.lots,
          openPrice: pos.openPrice,
          currentPrice: pos.currentPrice || pos.openPrice,
          floatingProfit: pos.floatingProfit || 0,
          isAlphaSync: Boolean(pos.isAlphaSync),
          source: pos.isAlphaSync ? 'ALPHASYNC' : 'MANUAL',
          traderName: pos.isAlphaSync ? (connectedTrader?.traderName || 'Master Trader') : 'Personal Manual Trade',
          openTime: pos.openTime ? new Date(pos.openTime).toISOString().replace('T', ' ').slice(0, 19) : '',
        });
      }
    }

    // 4. Fetch closed trade history for this copier account
    const closedLogs = await TradeLog.find({
      copierUserId: decoded.userId,
      status: 'CLOSED',
    })
      .sort({ closeTime: -1 })
      .limit(30)
      .populate('strategyId', 'traderName strategyTitle')
      .lean();

    // Helper to accurately extract broker profit or compute safe fallback
    const computeTradeProfit = (log: PopulatedTradeLog): number => {
      if (log.profit !== undefined && log.profit !== null && !isNaN(Number(log.profit))) {
        return Number(Number(log.profit).toFixed(2));
      }
      if (log.realizedProfit !== undefined && log.realizedProfit !== null && !isNaN(Number(log.realizedProfit))) {
        return Number(Number(log.realizedProfit).toFixed(2));
      }
      const openP = Number(log.openPrice);
      const closeP = Number(log.closePrice);
      const lots = Number(log.lots) || 0;
      // If openPrice or closePrice is 0 or invalid, NEVER subtract 0 from closePrice!
      if (!openP || openP <= 0 || !closeP || closeP <= 0 || !lots || lots <= 0) {
        return 0.0;
      }
      const dir = log.type === 'BUY' ? 1 : -1;
      const sym = String(log.symbol || '').toUpperCase();
      // Crypto (BTC, ETH, etc.): 1 lot = 1 coin
      if (sym.includes('BTC') || sym.includes('ETH') || sym.includes('SOL') || sym.includes('USDT') || sym.includes('CRYPTO')) {
        return Number(((closeP - openP) * dir * lots).toFixed(2));
      }
      // Standard Forex (EURUSD, GBPUSD, etc.): 1 lot = 100,000 units
      if (sym.includes('EUR') || sym.includes('GBP') || sym.includes('AUD') || sym.includes('NZD') || sym.includes('USD') || sym.includes('JPY') || sym.includes('CAD') || sym.includes('CHF')) {
        return Number(((closeP - openP) * dir * lots * 100000).toFixed(2));
      }
      // Gold / Metals (XAUUSD): 1 lot = 100 oz
      if (sym.includes('XAU') || sym.includes('GOLD')) {
        return Number(((closeP - openP) * dir * lots * 100).toFixed(2));
      }
      return Number(((closeP - openP) * dir * lots).toFixed(2));
    };

    const history = closedLogs.length > 0
      ? (closedLogs as unknown as PopulatedTradeLog[]).map((log) => ({
          id: String(log._id),
          ticket: log.copierTicket || 0,
          traderName: log.strategyId?.traderName || 'Master Trader',
          strategyTitle: log.strategyId?.strategyTitle || 'Strategy',
          symbol: log.symbol,
          type: log.type,
          lots: log.lots,
          openPrice: log.openPrice,
          closePrice: log.closePrice || log.openPrice,
          profit: computeTradeProfit(log),
          openTime: log.openTime ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19) : '',
          closeTime: log.closeTime ? new Date(log.closeTime).toISOString().replace('T', ' ').slice(0, 19) : '',
          isAlphaSync: true,
        }))
      : brokerRecentTrades.map((rt) => ({
          id: String(rt.id),
          ticket: Number(rt.id),
          traderName: connectedTrader?.traderName || 'Master Trader',
          strategyTitle: connectedTrader?.strategyTitle || 'Strategy',
          symbol: rt.symbol,
          type: rt.type,
          lots: rt.lots,
          openPrice: rt.openPrice,
          closePrice: rt.closePrice,
          profit: rt.profit,
          openTime: '',
          closeTime: rt.closeTime,
          isAlphaSync: false,
        }));

    const fleetEnabled = isFleetExecutionEnabled();
    const runningFleetKeys = fleetEnabled
      ? await getRunningFleetAccountKeys(false).catch(() => null)
      : null;
    const accountKey = buildFleetAccountKey('COPIER', account.login, account.server);
    const hbMs = account.fleetLastHeartbeatAt
      ? new Date(account.fleetLastHeartbeatAt).getTime()
      : 0;
    const freshHeartbeat = hbMs > 0 && Date.now() - hbMs <= 3 * 60 * 1000;
    const fleetLiveRunning = fleetEnabled
      ? runningFleetKeys !== null
        ? runningFleetKeys.has(accountKey) || freshHeartbeat
        : freshHeartbeat || account.fleetStatus === 'RUNNING'
      : (account.status || 'ONLINE') === 'ONLINE';

    return NextResponse.json({
      account: {
        id: String(account._id),
        accountName: account.accountName || `Account #${account.login}`,
        server: account.server,
        login: account.login,
        balance,
        equity,
        marginFree,
        margin,
        currency: account.currency || 'USD',
        leverage: account.leverage || 500,
        status: account.status || 'ONLINE',
        fleetStatus: account.fleetStatus || 'NONE',
        fleetLiveRunning,
        connectedTrader,
        connectedTraders,
        connectedAt: account.createdAt,
      },
      positions,
      history,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch account details';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePUT(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 });
    }

    const body = await req.json();
    const {
      subscriptionId,
      mt5Server,
      mt5Login,
      mt5MasterPassword,
      accountName,
      lotSizingMode,
      lotMultiplier,
      lotSize,
      emergencyStopEquity,
      maxOpenTrades,
    } = body;

    // Validate optional risk controls before touching DB
    const riskUpdates: Record<string, unknown> = {};
    if (lotSizingMode !== undefined) {
      if (lotSizingMode !== 'PROPORTIONAL' && lotSizingMode !== 'FIXED') {
        return NextResponse.json(
          { error: 'Invalid lot sizing mode. Must be PROPORTIONAL or FIXED.' },
          { status: 400 }
        );
      }
      riskUpdates.lotSizingMode = lotSizingMode;
    }
    if (lotMultiplier !== undefined) {
      const parsedMult = Number(lotMultiplier);
      if (!Number.isFinite(parsedMult) || parsedMult < 0.05 || parsedMult > 5.0) {
        return NextResponse.json(
          { error: 'Lot multiplier must be between 0.05x and 5.0x.' },
          { status: 400 }
        );
      }
      riskUpdates.lotMultiplier = Number(parsedMult.toFixed(2));
    }
    if (lotSize !== undefined) {
      const parsedLot = Number(lotSize);
      if (!Number.isFinite(parsedLot) || parsedLot < 0.01 || parsedLot > 50.0) {
        return NextResponse.json(
          { error: 'Fixed lot size must be between 0.01 and 50.0 lots.' },
          { status: 400 }
        );
      }
      riskUpdates.lotSize = Number(parsedLot.toFixed(2));
    }
    if (emergencyStopEquity !== undefined) {
      const parsedStop = Number(emergencyStopEquity);
      if (!Number.isFinite(parsedStop) || parsedStop < 0) {
        return NextResponse.json(
          { error: 'Equity stop floor must be $0 or greater.' },
          { status: 400 }
        );
      }
      riskUpdates.emergencyStopEquity = Number(parsedStop.toFixed(2));
    }
    if (maxOpenTrades !== undefined) {
      const parsedMax = Math.round(Number(maxOpenTrades));
      if (!Number.isFinite(parsedMax) || parsedMax < 1 || parsedMax > 50) {
        return NextResponse.json(
          { error: 'Max open trades must be between 1 and 50.' },
          { status: 400 }
        );
      }
      riskUpdates.maxOpenTrades = parsedMax;
    }
    const hasRiskUpdates = Object.keys(riskUpdates).length > 0;

    await connectToDatabase();
    const account = await CopierAccount.findOne({ _id: id, userId: decoded.userId });
    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    const previousServer = account.server;
    const previousLogin = account.login;
    let verifiedDefaultSymbol: string | undefined;

    if (mt5Server && mt5Login && mt5MasterPassword) {
      const liveBrokerData = await verifyRealMT5Credentials(
        mt5Server.trim(),
        String(mt5Login).trim(),
        String(mt5MasterPassword).trim()
      );

      if (!liveBrokerData || !liveBrokerData.success) {
        return NextResponse.json(
          { error: liveBrokerData?.error || 'Authentication failed on broker server.' },
          { status: 400 }
        );
      }

      const enc = encryptPassword(String(mt5MasterPassword).trim());
      account.server = mt5Server.trim();
      account.login = String(mt5Login).trim();
      account.encryptedPassword = enc.encrypted;
      account.iv = enc.iv;
      account.tag = enc.tag;
      account.balance = liveBrokerData.balance || 0;
      account.equity = liveBrokerData.equity || 0;
      verifiedDefaultSymbol = liveBrokerData.defaultSymbol;
      if (verifiedDefaultSymbol) {
        account.defaultSymbol = verifiedDefaultSymbol;
      }

      // Keep active subscriptions linked to this MT5 account synced with updated credentials
      await Subscription.updateMany(
        {
          copierUserId: decoded.userId,
          status: 'ACTIVE',
          $or: [
            ...(account.connectedSubscriptionId ? [{ _id: account.connectedSubscriptionId }] : []),
            { mt5Login: previousLogin, mt5Server: previousServer },
          ],
        },
        {
          $set: {
            mt5Server: account.server,
            mt5Login: account.login,
            ...(verifiedDefaultSymbol ? { defaultSymbol: verifiedDefaultSymbol } : {}),
            encryptedPassword: enc.encrypted,
            iv: enc.iv,
            tag: enc.tag,
          },
        }
      );
    }

    if (accountName) {
      account.accountName = accountName.trim();
    }

    await account.save();

    if (hasRiskUpdates) {
      if (subscriptionId && mongoose.Types.ObjectId.isValid(String(subscriptionId))) {
        await Subscription.updateOne(
          {
            _id: subscriptionId,
            copierUserId: decoded.userId,
            status: 'ACTIVE',
          },
          { $set: riskUpdates }
        );
      } else {
        await Subscription.updateMany(
          {
            copierUserId: decoded.userId,
            status: 'ACTIVE',
            $or: [
              ...(account.connectedSubscriptionId ? [{ _id: account.connectedSubscriptionId }] : []),
              { mt5Login: account.login, mt5Server: account.server },
              { mt5Login: previousLogin, mt5Server: previousServer },
            ],
          },
          { $set: riskUpdates }
        );
      }
    }

    const didChangeCredentials = Boolean(mt5Server && mt5Login && mt5MasterPassword);

    if (didChangeCredentials || hasRiskUpdates) {
      const accountKey = buildFleetAccountKey('COPIER', account.login, account.server);
      const syncKey = account.fleetSyncKey || generateFleetSyncKey();
      if (!account.fleetSyncKey) {
        account.fleetSyncKey = syncKey;
        await account.save().catch(() => null);
      }

      if (
        didChangeCredentials &&
        (account.login !== previousLogin || account.server !== previousServer)
      ) {
        await deprovisionCopierContainerIfIdle({
          copierUserId: decoded.userId,
          mt5Login: previousLogin,
          mt5Server: previousServer,
        }).catch(() => null);
      }

      const activeSubsCount = await Subscription.countDocuments({
        copierUserId: decoded.userId,
        mt5Login: account.login,
        mt5Server: account.server,
        status: 'ACTIVE',
      });

      if (activeSubsCount > 0) {
        await syncFleetCopierConfig({
          accountKey,
          copierUserId: decoded.userId,
          mt5Login: account.login,
          mt5Server: account.server,
        }).catch(() => null);

        if (didChangeCredentials && isFleetExecutionEnabled()) {
          const prov = await provisionCopierContainer({
            copierUserId: decoded.userId,
            mt5Login: account.login,
            mt5Server: account.server,
            mt5MasterPassword: String(mt5MasterPassword).trim(),
            syncKey,
            accountKey,
            startupSymbol: verifiedDefaultSymbol || account.defaultSymbol,
          }).catch(() => null);
          if (prov && !prov.skipped) {
            account.fleetNodeId = prov.nodeId;
            account.fleetContainerId = prov.containerId;
            account.fleetStatus = prov.ok ? prov.status || 'RUNNING' : 'ERROR';
            await account.save().catch(() => null);
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Account updated successfully',
      account: {
        id: String(account._id),
        accountName: account.accountName,
        server: account.server,
        login: account.login,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleDELETE(req: NextRequest, context: RouteContext) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const decoded = actualToken ? verifyToken(actualToken) : null;
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'Invalid account ID' }, { status: 400 });
    }

    await connectToDatabase();

    const account = await CopierAccount.findOne({ _id: id, userId: decoded.userId });
    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 });
    }

    // Cancel any active copy subscriptions tied to this MT5 account so worker stops copying to it
    const activeSubFilter = {
      copierUserId: decoded.userId,
      status: 'ACTIVE' as const,
      $or: [
        ...(account.connectedSubscriptionId ? [{ _id: account.connectedSubscriptionId }] : []),
        { mt5Login: account.login, mt5Server: account.server },
      ],
    };
    const affectedSubs = await Subscription.find(activeSubFilter, { _id: 1, strategyId: 1 }).lean();
    if (affectedSubs.length > 0) {
      await Subscription.updateMany(
        { _id: { $in: affectedSubs.map((s) => s._id) } },
        { $set: { status: 'CANCELLED' } }
      );

      const StrategyModel = (await import('@/models/Strategy')).default;
      const affectedStrategyIds = Array.from(
        new Set(affectedSubs.map((s) => String(s.strategyId)).filter(Boolean))
      );
      for (const sid of affectedStrategyIds) {
        const activeCount = await Subscription.countDocuments({
          strategyId: sid,
          status: 'ACTIVE',
        });
        await StrategyModel.findByIdAndUpdate(sid, { subscribersCount: activeCount });
      }
    }

    await CopierAccount.deleteOne({ _id: account._id, userId: decoded.userId });

    // Prevent deleted account from being auto-reseeded from User.mt5Account
    await User.updateOne(
      {
        _id: decoded.userId,
        'mt5Account.login': account.login,
        'mt5Account.server': account.server,
      },
      { $unset: { mt5Account: '' } }
    );

    // Clear stale snapshot cache for this copier login
    try {
      await mongoose.connection.db?.collection('copier_snapshots')?.deleteMany({
        copierUserId: new mongoose.Types.ObjectId(decoded.userId),
        copierLogin: String(account.login),
      });
    } catch {
      // ignore snapshot cleanup errors
    }

    await syncFleetCopierConfig({
      copierUserId: decoded.userId,
      mt5Login: account.login,
      mt5Server: account.server,
    }).catch(() => null);

    if (isFleetExecutionEnabled()) {
      await deprovisionCopierContainerIfIdle({
        copierUserId: decoded.userId,
        mt5Login: account.login,
        mt5Server: account.server,
      }).catch(() => null);
    }

    return NextResponse.json({
      success: true,
      cancelledSubscriptions: affectedSubs.length,
      message:
        affectedSubs.length > 0
          ? `Account removed and ${affectedSubs.length} active copy subscription(s) cancelled.`
          : 'Account removed successfully',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to remove account';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const GET = withAudit(handleGET);
export const PUT = withAudit(handlePUT);
export const DELETE = withAudit(handleDELETE);
