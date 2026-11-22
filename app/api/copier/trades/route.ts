import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import TradeLog, { ITradeLog } from '@/models/TradeLog';
import CopierAccount from '@/models/CopierAccount';
import Subscription from '@/models/Subscription';
import { verifyToken } from '@/lib/auth';
import { decryptPassword } from '@/lib/crypto';
import { closeRealMT5Positions, MT5ClosedPosition } from '@/lib/mt5';
import {
  dispatchCopierCommand,
  ensureUserFleetRoomsRunning,
  getSignalServerUrl,
  isFleetExecutionEnabled,
} from '@/lib/fleet';
import {
  ClosedTrade,
  CopierSnapshotDoc,
  OpenTradePosition,
  PopulatedStrategySummary,
  SnapshotPosition,
} from '@/types';

type PopulatedTradeLog = Omit<ITradeLog, 'strategyId'> & {
  strategyId?: PopulatedStrategySummary | null;
};

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const user = actualToken ? verifyToken(actualToken) : null;
    if (!user) {
      return NextResponse.json({ positions: [] });
    }

    await connectToDatabase();
    const mongoose = (await import('mongoose')).default;

    if (isFleetExecutionEnabled()) {
      void ensureUserFleetRoomsRunning(user.userId, user.role).catch(() => null);
    }

    // 1. Fetch live snapshots from worker across all copier accounts for this user
    const snapshotPositions: SnapshotPosition[] = [];
    try {
      const snapshots = await mongoose.connection.db
        ?.collection<CopierSnapshotDoc>('copier_snapshots')
        ?.find({ copierUserId: new mongoose.Types.ObjectId(user.userId) })
        ?.toArray();
      if (Array.isArray(snapshots)) {
        const seenTickets = new Set<number>();
        for (const snap of snapshots) {
          if (Array.isArray(snap.positions)) {
            for (const pos of snap.positions) {
              const t = Number(pos.ticket || 0);
              if (t && seenTickets.has(t)) continue;
              if (t) seenTickets.add(t);
              snapshotPositions.push({ ...pos, _copierLogin: snap.copierLogin || '' });
            }
          }
        }
      }
    } catch {
      // ignore
    }

    // 2. Fetch open tradelogs to match master strategy names
    const openLogs = (await TradeLog.find({
      copierUserId: user.userId,
      status: 'OPEN',
    })
      .populate('strategyId', 'traderName strategyTitle')
      .lean()) as unknown as PopulatedTradeLog[];

    const openLogMapByCopierTicket: Record<number, PopulatedTradeLog> = {};
    const openLogMapByMasterTicket: Record<number, PopulatedTradeLog> = {};
    for (const log of openLogs) {
      if (log.copierTicket) openLogMapByCopierTicket[log.copierTicket] = log;
      if (log.masterTicket) openLogMapByMasterTicket[log.masterTicket] = log;
    }

    // 3. Format positions from live snapshots (includes personal manual trades)
    let positions: OpenTradePosition[] = [];
    if (snapshotPositions.length > 0) {
      positions = snapshotPositions.map((pos) => {
        const matchedLog = openLogMapByCopierTicket[pos.ticket] || null;
        const traderName = matchedLog?.strategyId?.traderName || (pos.isAlphaSync ? 'Master Trader' : 'Personal Manual Trade');
        const strategyTitle = matchedLog?.strategyId?.strategyTitle || (pos.isAlphaSync ? 'Copied Strategy' : 'Manual MT5 Order');

        return {
          id: String(pos.ticket),
          ticket: pos.ticket,
          copierLogin: pos._copierLogin || '',
          subscriptionId: matchedLog?.subscriptionId ? String(matchedLog.subscriptionId) : '',
          strategyId: matchedLog?.strategyId?._id ? String(matchedLog.strategyId._id) : '',
          traderName,
          strategyTitle,
          symbol: pos.symbol,
          type: pos.type,
          lots: pos.lots,
          openPrice: pos.openPrice,
          currentPrice: pos.currentPrice || pos.openPrice,
          floatingProfit: pos.floatingProfit || 0,
          isAlphaSync: Boolean(pos.isAlphaSync),
          source: pos.isAlphaSync ? 'ALPHASYNC' : 'MANUAL',
          magic: pos.magic,
          comment: pos.comment,
          openTime: pos.openTime ? new Date(pos.openTime).toISOString().replace('T', ' ').slice(0, 19) : new Date().toISOString(),
        };
      });
    } else {
      // Fallback to open TradeLog records
      positions = openLogs.map((log) => ({
        id: String(log._id),
        ticket: log.copierTicket || 0,
        subscriptionId: String(log.subscriptionId || ''),
        strategyId: String(log.strategyId?._id || log.strategyId || ''),
        traderName: log.strategyId?.traderName || 'Master Trader',
        strategyTitle: log.strategyId?.strategyTitle || 'Copied Strategy',
        symbol: log.symbol,
        type: log.type,
        lots: log.lots,
        openPrice: log.openPrice,
        currentPrice: log.openPrice,
        floatingProfit: log.floatingProfit || 0,
        isAlphaSync: true,
        source: 'ALPHASYNC',
        magic: 999111,
        comment: `ASYNC_${log.masterTicket}`,
        openTime: log.openTime ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19) : new Date().toISOString(),
        stopLoss: log.stopLoss,
        takeProfit: log.takeProfit,
      }));
    }

    // 4. Fetch closed trade history for this copier (with optional pagination)
    const url = new URL(req.url);
    const historyPageRaw = Number(url.searchParams.get('historyPage') || 1);
    const historyPage =
      Number.isFinite(historyPageRaw) && historyPageRaw >= 1 ? Math.floor(historyPageRaw) : 1;
    const historyLimitRaw = Number(url.searchParams.get('historyLimit') || 30);
    const historyLimit = Number.isFinite(historyLimitRaw)
      ? Math.min(100, Math.max(1, Math.floor(historyLimitRaw)))
      : 30;
    const historySkip = (historyPage - 1) * historyLimit;

    const [historyTotal, closedLogs] = await Promise.all([
      TradeLog.countDocuments({ copierUserId: user.userId, status: 'CLOSED' }),
      TradeLog.find({
        copierUserId: user.userId,
        status: 'CLOSED',
      })
        .sort({ closeTime: -1 })
        .skip(historySkip)
        .limit(historyLimit)
        .populate('strategyId', 'traderName strategyTitle')
        .lean() as unknown as Promise<PopulatedTradeLog[]>,
    ]);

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

    let history = closedLogs.map((log) => ({
      id: String(log._id),
      ticket: log.copierTicket || 0,
      traderName: log.strategyId?.traderName || 'Master Trader',
      strategyTitle: log.strategyId?.strategyTitle || 'Copied Strategy',
      symbol: log.symbol,
      type: log.type,
      lots: log.lots,
      openPrice: log.openPrice,
      closePrice: log.closePrice || log.openPrice,
      profit: computeTradeProfit(log),
      openTime: log.openTime ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19) : '',
      closeTime: log.closeTime ? new Date(log.closeTime).toISOString().replace('T', ' ').slice(0, 19) : '',
      isAlphaSync: true,
    }));

    let effectiveHistoryTotal = historyTotal;

    if (history.length === 0 && historyPage === 1) {
      // If no copier closed logs, check if current user is a master trader with strategy trades
      const StrategyModel = (await import('@/models/Strategy')).default;
      const userStrategy = await StrategyModel.findOne({ userId: user.userId }).lean();
      if (userStrategy) {
        const [stratTotal, strategyLogs] = await Promise.all([
          TradeLog.countDocuments({ strategyId: userStrategy._id, status: 'CLOSED' }),
          TradeLog.find({
            strategyId: userStrategy._id,
            status: 'CLOSED',
          })
            .sort({ closeTime: -1 })
            .limit(Math.max(historyLimit, 50))
            .populate('strategyId', 'traderName strategyTitle')
            .lean() as unknown as Promise<PopulatedTradeLog[]>,
        ]);

        if (strategyLogs.length > 0) {
          effectiveHistoryTotal = stratTotal;
          history = strategyLogs.map((log) => ({
            id: String(log._id),
            ticket: log.copierTicket || log.masterTicket || 0,
            traderName: userStrategy.traderName,
            strategyTitle: userStrategy.strategyTitle,
            symbol: log.symbol,
            type: log.type,
            lots: log.lots,
            openPrice: log.openPrice,
            closePrice: log.closePrice || log.openPrice,
            profit: computeTradeProfit(log),
            openTime: log.openTime ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19) : '',
            closeTime: log.closeTime ? new Date(log.closeTime).toISOString().replace('T', ' ').slice(0, 19) : '',
            isAlphaSync: true,
          }));
        } else if (userStrategy.recentTrades && Array.isArray(userStrategy.recentTrades) && userStrategy.recentTrades.length > 0) {
          effectiveHistoryTotal = userStrategy.recentTrades.length;
          history = (userStrategy.recentTrades as ClosedTrade[]).map((t, idx: number) => ({
            id: t.id || `st_${idx}`,
            ticket: Number(t.id) || (960000000 + idx),
            traderName: userStrategy.traderName,
            strategyTitle: userStrategy.strategyTitle,
            symbol: t.symbol,
            type: t.type,
            lots: t.lots,
            openPrice: t.openPrice,
            closePrice: t.closePrice,
            profit: Number((t.profit || 0).toFixed(2)),
            openTime: t.closeTime || '',
            closeTime: t.closeTime || '',
            isAlphaSync: true,
          }));
        }
      }
    }

    return NextResponse.json({
      positions,
      history,
      historyPagination: {
        page: historyPage,
        limit: historyLimit,
        total: effectiveHistoryTotal,
        hasMore: historySkip + history.length < effectiveHistoryTotal,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch trades';
    return NextResponse.json({ error: message, positions: [], history: [] }, { status: 500 });
  }
}

async function syncClosedTradesToDb(userId: string, closedList: MT5ClosedPosition[]) {
  if (closedList.length === 0) return;

  const now = new Date();
  const tickets = closedList.map((c) => Number(c.ticket)).filter((t) => t > 0);

  await Promise.all(
    closedList.map((item) =>
      TradeLog.updateMany(
        {
          copierUserId: userId,
          copierTicket: Number(item.ticket),
          status: 'OPEN',
        },
        {
          $set: {
            status: 'CLOSED',
            closePrice: Number(item.closePrice),
            closeTime: now,
            profit: Number(item.profit),
            realizedProfit: Number(item.profit),
          },
        }
      )
    )
  );

  if (tickets.length > 0) {
    try {
      await mongoose.connection.db
        ?.collection('copier_snapshots')
        ?.updateMany(
          { copierUserId: new mongoose.Types.ObjectId(userId) },
          { $pull: { positions: { ticket: { $in: tickets } } } } as unknown as Record<string, unknown>
        );
    } catch {
      // ignore snapshot cache pull errors; next worker heartbeat overwrites
    }
  }
}

interface MT5CredentialEntry {
  server: string;
  login: string;
  password: string;
}

async function getUserCopierCredentials(userId: string): Promise<MT5CredentialEntry[]> {
  const seen = new Set<string>();
  const creds: MT5CredentialEntry[] = [];

  const accounts = await CopierAccount.find({ userId }).lean();
  for (const acc of accounts) {
    if (!acc.encryptedPassword || !acc.iv || !acc.tag) continue;
    const key = `${acc.login}|${acc.server}`;
    if (seen.has(key)) continue;
    try {
      const password = decryptPassword(acc.encryptedPassword, acc.iv, acc.tag);
      seen.add(key);
      creds.push({ server: acc.server, login: acc.login, password });
    } catch {
      // skip corrupted entry
    }
  }

  const activeSubs = await Subscription.find({ copierUserId: userId, status: 'ACTIVE' }).lean();
  for (const sub of activeSubs) {
    if (!sub.encryptedPassword || !sub.iv || !sub.tag) continue;
    const key = `${sub.mt5Login}|${sub.mt5Server}`;
    if (seen.has(key)) continue;
    try {
      const password = decryptPassword(sub.encryptedPassword, sub.iv, sub.tag);
      seen.add(key);
      creds.push({ server: sub.mt5Server, login: sub.mt5Login, password });
    } catch {
      // skip corrupted entry
    }
  }

  return creds;
}

async function getUserCopierAccountRefs(
  userId: string
): Promise<Array<{ server: string; login: string }>> {
  const seen = new Set<string>();
  const refs: Array<{ server: string; login: string }> = [];

  const [accounts, activeSubs] = await Promise.all([
    CopierAccount.find({ userId }).select('server login').lean(),
    Subscription.find({ copierUserId: userId, status: 'ACTIVE' })
      .select('mt5Server mt5Login')
      .lean(),
  ]);

  for (const acc of accounts) {
    const key = `${acc.login}|${acc.server}`;
    if (seen.has(key)) continue;
    seen.add(key);
    refs.push({ server: acc.server, login: acc.login });
  }
  for (const sub of activeSubs) {
    const key = `${sub.mt5Login}|${sub.mt5Server}`;
    if (seen.has(key)) continue;
    seen.add(key);
    refs.push({ server: sub.mt5Server, login: sub.mt5Login });
  }
  return refs;
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const user = actualToken ? verifyToken(actualToken) : null;
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action, ticket, copierLogin } = body;

    await connectToDatabase();
    const useFleet = isFleetExecutionEnabled() && Boolean(getSignalServerUrl());

    if (action === 'CLOSE') {
      const ticketNum = Number(ticket);
      if (!ticketNum || Number.isNaN(ticketNum)) {
        return NextResponse.json({ error: 'A valid MT5 position ticket is required.' }, { status: 400 });
      }

      const accountRefs = useFleet
        ? await getUserCopierAccountRefs(user.userId)
        : await getUserCopierCredentials(user.userId);

      if (accountRefs.length === 0) {
        return NextResponse.json(
          { error: 'No connected MT5 copier account found for your profile.' },
          { status: 404 }
        );
      }

      let resolvedLogin = copierLogin ? String(copierLogin).trim() : '';

      if (!resolvedLogin) {
        const snap = await mongoose.connection.db
          ?.collection('copier_snapshots')
          ?.findOne({
            copierUserId: new mongoose.Types.ObjectId(user.userId),
            'positions.ticket': ticketNum,
          });
        if (snap?.copierLogin) {
          resolvedLogin = String(snap.copierLogin).trim();
        }
      }

      if (!resolvedLogin) {
        const log = await TradeLog.findOne({
          copierUserId: user.userId,
          copierTicket: ticketNum,
          status: 'OPEN',
        }).lean();
        if (log?.subscriptionId) {
          const sub = await Subscription.findById(log.subscriptionId).lean();
          if (sub?.mt5Login) {
            resolvedLogin = String(sub.mt5Login).trim();
          }
        }
      }

      if (useFleet) {
        const targetRef =
          (resolvedLogin
            ? accountRefs.find((c) => c.login === resolvedLogin)
            : undefined) || (accountRefs.length === 1 ? accountRefs[0] : undefined);

        if (!targetRef) {
          return NextResponse.json(
            { error: `Could not match ticket #${ticketNum} to an active MT5 copier account.` },
            { status: 404 }
          );
        }

        const cmdRes = await dispatchCopierCommand({
          copierUserId: user.userId,
          mt5Login: targetRef.login,
          mt5Server: targetRef.server,
          action: 'CLOSE_TICKET',
          ticket: ticketNum,
        });

        if (!cmdRes.ok) {
          return NextResponse.json(
            { error: cmdRes.error || `Failed to dispatch close command for ticket #${ticketNum}.` },
            { status: 502 }
          );
        }

        if (cmdRes.executed && cmdRes.closed.length > 0) {
          const mappedClosed: MT5ClosedPosition[] = cmdRes.closed.map((c) => ({
            ticket: Number(c.ticket),
            symbol: c.symbol,
            closePrice: Number(c.closePrice),
            profit: Number(c.profit),
          }));
          await syncClosedTradesToDb(user.userId, mappedClosed);
          const closed = mappedClosed[0];
          return NextResponse.json({
            success: true,
            message: `Closed MT5 position #${closed.ticket} (${closed.symbol}) at ${closed.closePrice} (P/L: $${closed.profit.toFixed(2)})`,
            closed,
          });
        }

        if (cmdRes.executed && cmdRes.failed.length > 0) {
          return NextResponse.json(
            { error: cmdRes.failed[0]?.error || cmdRes.error || `Failed to close position #${ticketNum}.` },
            { status: 502 }
          );
        }

        return NextResponse.json(
          {
            success: true,
            queued: true,
            commandId: cmdRes.commandId,
            message: `Close instruction queued for MT5 position #${ticketNum}.`,
          },
          { status: 202 }
        );
      }

      const allCreds = accountRefs as MT5CredentialEntry[];
      const targetCred =
        (resolvedLogin ? allCreds.find((c) => c.login === resolvedLogin) : undefined) ||
        (allCreds.length === 1 ? allCreds[0] : undefined);

      if (!targetCred) {
        return NextResponse.json(
          { error: `Could not match ticket #${ticketNum} to an active MT5 copier account.` },
          { status: 404 }
        );
      }

      const mt5Res = await closeRealMT5Positions({
        server: targetCred.server,
        login: targetCred.login,
        password: targetCred.password,
        ticket: ticketNum,
      });

      if (!mt5Res.success || mt5Res.closed.length === 0) {
        return NextResponse.json(
          { error: mt5Res.error || `Failed to close MT5 position #${ticketNum}.` },
          { status: 502 }
        );
      }

      await syncClosedTradesToDb(user.userId, mt5Res.closed);
      const closed = mt5Res.closed[0];

      return NextResponse.json({
        success: true,
        message: `Closed MT5 position #${closed.ticket} (${closed.symbol}) at ${closed.closePrice} (P/L: $${closed.profit.toFixed(2)})`,
        closed,
      });
    }

    if (action === 'CLOSE_ALL') {
      if (useFleet) {
        const accountRefs = await getUserCopierAccountRefs(user.userId);
        if (accountRefs.length === 0) {
          return NextResponse.json(
            { error: 'No connected MT5 copier account credentials found for your profile.' },
            { status: 404 }
          );
        }

        const results = await Promise.all(
          accountRefs.map((acc) =>
            dispatchCopierCommand({
              copierUserId: user.userId,
              mt5Login: acc.login,
              mt5Server: acc.server,
              action: 'CLOSE_ALL',
            })
          )
        );

        const allClosed: MT5ClosedPosition[] = [];
        const allFailed: Array<{ ticket?: number; symbol?: string; error?: string }> = [];
        let anyQueued = false;
        let lastError = '';

        for (const r of results) {
          if (r.queued) anyQueued = true;
          if (!r.ok && r.error) lastError = r.error;
          for (const c of r.closed) {
            allClosed.push({
              ticket: Number(c.ticket),
              symbol: c.symbol,
              closePrice: Number(c.closePrice),
              profit: Number(c.profit),
            });
          }
          if (r.failed.length > 0) allFailed.push(...r.failed);
        }

        await syncClosedTradesToDb(user.userId, allClosed);

        if (allClosed.length === 0 && !anyQueued && (allFailed.length > 0 || lastError)) {
          return NextResponse.json(
            {
              error: lastError || allFailed[0]?.error || 'Failed to dispatch close-all command.',
              failed: allFailed,
            },
            { status: 502 }
          );
        }

        return NextResponse.json(
          {
            success: true,
            queued: anyQueued,
            message:
              allClosed.length > 0
                ? `Closed ${allClosed.length} open MT5 position(s).`
                : anyQueued
                ? 'Close-all instruction queued across your MT5 copier terminal(s).'
                : 'No open positions found on your MT5 accounts.',
            closed: allClosed,
            failed: allFailed,
          },
          { status: anyQueued && allClosed.length === 0 ? 202 : 200 }
        );
      }

      const allCreds = await getUserCopierCredentials(user.userId);
      if (allCreds.length === 0) {
        return NextResponse.json(
          { error: 'No connected MT5 copier account credentials found for your profile.' },
          { status: 404 }
        );
      }

      const allClosed: MT5ClosedPosition[] = [];
      const allFailed: Array<{ ticket?: number; symbol?: string; error?: string }> = [];
      let lastError = '';

      for (const cred of allCreds) {
        const mt5Res = await closeRealMT5Positions({
          server: cred.server,
          login: cred.login,
          password: cred.password,
          closeAll: true,
        });
        if (mt5Res.closed.length > 0) {
          allClosed.push(...mt5Res.closed);
        }
        if (mt5Res.failed.length > 0) {
          allFailed.push(...mt5Res.failed);
        }
        if (!mt5Res.success && mt5Res.error) {
          lastError = mt5Res.error;
        }
      }

      await syncClosedTradesToDb(user.userId, allClosed);

      if (allClosed.length === 0 && (allFailed.length > 0 || lastError)) {
        return NextResponse.json(
          {
            error: lastError || allFailed[0]?.error || 'Failed to close open MT5 positions.',
            failed: allFailed,
          },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        message:
          allClosed.length > 0
            ? `Closed ${allClosed.length} open MT5 position(s).`
            : 'No open positions found on your MT5 accounts.',
        closed: allClosed,
        failed: allFailed,
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Action failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
