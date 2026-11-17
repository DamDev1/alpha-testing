import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import CopierAccount from '@/models/CopierAccount';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import TradeLog from '@/models/TradeLog';
import { verifyToken } from '@/lib/auth';
import { getUserWalletHistory } from '@/lib/walletHistory';
import { ClosedTrade, CopierSnapshotDoc, PopulatedStrategySummary } from '@/types';
import { ITradeLog } from '@/models/TradeLog';

type PopulatedLog = Omit<ITradeLog, 'strategyId'> & {
  strategyId?: PopulatedStrategySummary | null;
};

function requireAdmin(req: NextRequest) {
  const cookieToken = req.cookies.get('token')?.value;
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const token = cookieToken || bearerToken;
  if (!token) return null;
  const user = verifyToken(token);
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { error: 'Forbidden: Dedicated Admin login required' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    await connectToDatabase();

    const userDoc = await User.findById(id).lean();
    if (!userDoc) {
      return NextResponse.json({ error: 'Copy Trader not found' }, { status: 404 });
    }

    const [accountsDocs, subsDocs, openLogs, closedLogs] = await Promise.all([
      CopierAccount.find({ userId: id }).sort({ createdAt: -1 }).lean(),
      Subscription.find({ copierUserId: id }).sort({ createdAt: -1 }).lean(),
      TradeLog.find({ copierUserId: id, status: 'OPEN' })
        .populate('strategyId', 'traderName strategyTitle')
        .lean(),
      TradeLog.find({ copierUserId: id, status: 'CLOSED' })
        .sort({ closeTime: -1 })
        .limit(100)
        .populate('strategyId', 'traderName strategyTitle')
        .lean(),
    ]);

    // Check live worker snapshot if available
    let snapshot: CopierSnapshotDoc | null = null;
    try {
      if (mongoose.Types.ObjectId.isValid(id)) {
        snapshot =
          (await mongoose.connection.db
            ?.collection<CopierSnapshotDoc>('copier_snapshots')
            ?.findOne({
              copierUserId: new mongoose.Types.ObjectId(id),
            })) || null;
      }
    } catch {
      // ignore
    }

    const accounts = accountsDocs.map((a) => ({
      id: String(a._id),
      accountName: a.accountName || `MT5 #${a.login}`,
      server: a.server,
      login: a.login,
      initialBalance: a.initialBalance || a.balance || 0,
      balance: a.balance || 0,
      equity: a.equity || 0,
      currency: a.currency || 'USD',
      leverage: a.leverage || 500,
      connectedStrategyId: a.connectedStrategyId ? String(a.connectedStrategyId) : undefined,
      connectedStrategyTitle: a.connectedStrategyTitle,
      connectedTraderName: a.connectedTraderName,
      status: a.status || 'ONLINE',
    }));

    const accountByLogin = new Map(
      accounts.map((a) => [String(a.login).trim(), a])
    );

    const subscriptions = subsDocs.map((s) => {
      const matchedAcc = accountByLogin.get(String(s.mt5Login).trim());
      const initialBalance =
        s.initialBalance || matchedAcc?.initialBalance || matchedAcc?.balance || 0;
      const currentBalance =
        matchedAcc?.balance ?? s.currentBalance ?? initialBalance;
      const currentEquity =
        matchedAcc?.equity ?? s.currentEquity ?? currentBalance;

      return {
        id: String(s._id),
        copierUserId: String(s.copierUserId),
        copierEmail: s.copierEmail,
        strategyId: String(s.strategyId),
        strategyTitle: s.strategyTitle,
        traderName: s.traderName,
        mt5Server: s.mt5Server,
        mt5Login: s.mt5Login,
        initialBalance,
        currentBalance,
        currentEquity,
        lotSize: s.lotSize,
        lotSizingMode: s.lotSizingMode || 'PROPORTIONAL',
        lotMultiplier: s.lotMultiplier || 1.0,
        monthlyPrice: s.monthlyPrice,
        platformFee: s.platformFee,
        traderPayout: s.traderPayout,
        status: s.status,
        escrowStatus: s.escrowStatus || 'LOCKED',
        startDate: s.startDate.toISOString(),
        expiryDate: s.expiryDate.toISOString(),
        flutterwaveRef: s.flutterwaveRef,
      };
    });

    let openPositions: Array<{
      id: string;
      ticket: number;
      traderName: string;
      strategyTitle: string;
      symbol: string;
      type: 'BUY' | 'SELL';
      lots: number;
      openPrice: number;
      currentPrice: number;
      floatingProfit: number;
      openTime: string;
    }> = [];
    if (snapshot && Array.isArray(snapshot.positions) && snapshot.positions.length > 0) {
      openPositions = snapshot.positions.map((pos) => ({
        id: String(pos.ticket),
        ticket: pos.ticket,
        traderName: pos.isAlphaSync ? 'Master Trader' : 'Manual Order',
        strategyTitle: pos.isAlphaSync ? 'Copied Strategy' : 'Manual MT5 Order',
        symbol: pos.symbol,
        type: pos.type,
        lots: pos.lots,
        openPrice: pos.openPrice,
        currentPrice: pos.currentPrice || pos.openPrice,
        floatingProfit: Number((pos.floatingProfit || 0).toFixed(2)),
        openTime: pos.openTime
          ? new Date(pos.openTime).toISOString().replace('T', ' ').slice(0, 19)
          : '',
      }));
    } else {
      openPositions = (openLogs as unknown as PopulatedLog[]).map((log) => ({
        id: String(log._id),
        ticket: log.copierTicket || 0,
        traderName: log.strategyId?.traderName || 'Master Trader',
        strategyTitle: log.strategyId?.strategyTitle || 'Copied Strategy',
        symbol: log.symbol,
        type: log.type,
        lots: log.lots,
        openPrice: log.openPrice,
        currentPrice: log.openPrice,
        floatingProfit: Number((log.floatingProfit || 0).toFixed(2)),
        openTime: log.openTime
          ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19)
          : '',
      }));
    }

    let tradeHistory = (closedLogs as unknown as PopulatedLog[]).map((log) => {
      const rawProfit =
        log.profit !== undefined && log.profit !== null
          ? Number(log.profit)
          : log.realizedProfit !== undefined && log.realizedProfit !== null
          ? Number(log.realizedProfit)
          : 0;
      return {
        id: String(log._id),
        ticket: log.copierTicket || 0,
        traderName: log.strategyId?.traderName || 'Master Trader',
        strategyTitle: log.strategyId?.strategyTitle || 'Copied Strategy',
        symbol: log.symbol,
        type: log.type,
        lots: log.lots,
        openPrice: log.openPrice,
        closePrice: log.closePrice || log.openPrice,
        profit: Number(rawProfit.toFixed(2)),
        openTime: log.openTime
          ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19)
          : '',
        closeTime: log.closeTime
          ? new Date(log.closeTime).toISOString().replace('T', ' ').slice(0, 19)
          : '',
      };
    });

    // If no direct TradeLog rows yet, pull replicated trades from connected Strategy documents
    if (tradeHistory.length === 0 && subsDocs.length > 0) {
      const strategyIds = subsDocs
        .map((s) => s.strategyId)
        .filter((sid) => Boolean(sid));
      const connectedStrategies = await Strategy.find({ _id: { $in: strategyIds } }).lean();

      const syncedTrades: typeof tradeHistory = [];
      for (const strat of connectedStrategies) {
        const recent = (Array.isArray(strat.recentTrades) ? strat.recentTrades : []) as Array<
          ClosedTrade & { id?: string }
        >;
        recent.forEach((t, idx: number) => {
          syncedTrades.push({
            id: t.id || `${String(strat._id)}_${idx}`,
            ticket: Number(t.id) || 880000 + idx,
            traderName: strat.traderName,
            strategyTitle: strat.strategyTitle,
            symbol: t.symbol,
            type: t.type,
            lots: t.lots,
            openPrice: t.openPrice,
            closePrice: t.closePrice,
            profit: Number(Number(t.profit || 0).toFixed(2)),
            openTime: t.closeTime || '',
            closeTime: t.closeTime || '',
          });
        });
      }
      if (syncedTrades.length > 0) {
        tradeHistory = syncedTrades;
      }
    }

    const totalProfit = Number(
      tradeHistory
        .filter((t) => t.profit > 0)
        .reduce((sum, t) => sum + t.profit, 0)
        .toFixed(2)
    );
    const totalLoss = Number(
      Math.abs(
        tradeHistory
          .filter((t) => t.profit < 0)
          .reduce((sum, t) => sum + t.profit, 0)
      ).toFixed(2)
    );
    const netPnl = Number((totalProfit - totalLoss).toFixed(2));
    const winsCount = tradeHistory.filter((t) => t.profit > 0).length;
    const winRatePercent =
      tradeHistory.length > 0
        ? Number(((winsCount / tradeHistory.length) * 100).toFixed(1))
        : 0;

    const walletHistory = await getUserWalletHistory(String(userDoc._id), 'COPIER');

    return NextResponse.json({
      user: {
        id: String(userDoc._id),
        name: userDoc.name,
        email: userDoc.email,
        role: userDoc.role,
        isSuspended: Boolean(userDoc.isSuspended),
        walletBalance: userDoc.walletBalance || 0,
        escrowBalance: userDoc.escrowBalance || 0,
        createdAt: userDoc.createdAt ? userDoc.createdAt.toISOString() : new Date().toISOString(),
        mt5Account: userDoc.mt5Account
          ? {
              server: userDoc.mt5Account.server,
              login: userDoc.mt5Account.login,
              balance: userDoc.mt5Account.balance || 0,
              equity: userDoc.mt5Account.equity || 0,
            }
          : undefined,
      },
      accounts,
      subscriptions,
      openPositions,
      tradeHistory,
      walletHistory,
      summary: {
        totalProfit,
        totalLoss,
        netPnl,
        winRatePercent,
        totalClosedTrades: tradeHistory.length,
        openPositionsCount: openPositions.length,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load Copy Trader portfolio';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

