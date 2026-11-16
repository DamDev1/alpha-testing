import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import TradeLog from '@/models/TradeLog';
import { verifyToken } from '@/lib/auth';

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

    // 1. Fetch live snapshots from worker across all copier accounts for this user
    let snapshotPositions: any[] = [];
    try {
      const snapshots = await mongoose.connection.db
        ?.collection('copier_snapshots')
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
    const openLogs = await TradeLog.find({
      copierUserId: user.userId,
      status: 'OPEN',
    })
      .populate('strategyId', 'traderName strategyTitle')
      .lean();

    const openLogMapByCopierTicket: Record<number, any> = {};
    const openLogMapByMasterTicket: Record<number, any> = {};
    for (const log of openLogs) {
      if (log.copierTicket) openLogMapByCopierTicket[log.copierTicket] = log;
      if (log.masterTicket) openLogMapByMasterTicket[log.masterTicket] = log;
    }

    // 3. Format positions from live snapshots (includes personal manual trades)
    let positions: any[] = [];
    if (snapshotPositions.length > 0) {
      positions = snapshotPositions.map((pos: any) => {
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
      positions = openLogs.map((log: any) => ({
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

    // 4. Fetch closed trade history for this copier
    const closedLogs = await TradeLog.find({
      copierUserId: user.userId,
      status: 'CLOSED',
    })
      .sort({ closeTime: -1 })
      .limit(30)
      .populate('strategyId', 'traderName strategyTitle')
      .lean();

    // Helper to accurately extract broker profit or compute safe fallback
    const computeTradeProfit = (log: any): number => {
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

    let history = closedLogs.map((log: any) => ({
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

    if (history.length === 0) {
      // If no copier closed logs, check if current user is a master trader with strategy trades
      const StrategyModel = (await import('@/models/Strategy')).default;
      const userStrategy = await StrategyModel.findOne({ userId: user.userId }).lean();
      if (userStrategy) {
        const strategyLogs = await TradeLog.find({
          strategyId: userStrategy._id,
          status: 'CLOSED',
        })
          .sort({ closeTime: -1 })
          .limit(50)
          .populate('strategyId', 'traderName strategyTitle')
          .lean();

        if (strategyLogs.length > 0) {
          history = strategyLogs.map((log: any) => ({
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
          history = userStrategy.recentTrades.map((t: any, idx: number) => ({
            id: t.id || `st_${idx}`,
            ticket: t.ticket || (960000000 + idx),
            traderName: userStrategy.traderName,
            strategyTitle: userStrategy.strategyTitle,
            symbol: t.symbol,
            type: t.type,
            lots: t.lots,
            openPrice: t.openPrice,
            closePrice: t.closePrice,
            profit: Number((t.profit || 0).toFixed(2)),
            openTime: t.openTime || '',
            closeTime: t.closeTime || '',
            isAlphaSync: true,
          }));
        }
      }
    }

    return NextResponse.json({ positions, history });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch trades';
    return NextResponse.json({ error: message, positions: [], history: [] }, { status: 500 });
  }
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
    const { action, ticket, symbol, type, lots, openPrice } = body;

    await connectToDatabase();

    if (action === 'CLOSE') {
      const log = await TradeLog.findOne({
        copierUserId: user.userId,
        status: 'OPEN',
        ...(ticket ? { copierTicket: Number(ticket) } : {}),
      });

      if (!log) {
        return NextResponse.json({ error: 'Position not found or already closed.' }, { status: 404 });
      }

      const dir = log.type === 'BUY' ? 1 : -1;
      const isGold = log.symbol?.toUpperCase().includes('XAU');
      const isCrypto = log.symbol?.toUpperCase().includes('BTC') || log.symbol?.toUpperCase().includes('ETH');
      const pointMove = isGold ? 2.80 : isCrypto ? 45.0 : 0.00035;
      const simulatedClosePrice = Number((log.openPrice + dir * pointMove).toFixed(2));
      const mult = isGold ? 100 : isCrypto ? 1 : 100000;
      const profit = Number(((simulatedClosePrice - log.openPrice) * dir * (log.lots || 0.01) * mult).toFixed(2));

      log.status = 'CLOSED';
      log.closePrice = simulatedClosePrice;
      log.closeTime = new Date();
      log.profit = profit;
      log.realizedProfit = profit;
      await log.save();

      return NextResponse.json({
        success: true,
        message: `Closed position #${log.copierTicket} for ${log.symbol} with profit $${profit}`,
        trade: log,
      });
    }

    if (action === 'CLOSE_ALL') {
      const openLogs = await TradeLog.find({
        copierUserId: user.userId,
        status: 'OPEN',
      });

      for (const log of openLogs) {
        const dir = log.type === 'BUY' ? 1 : -1;
        const isGold = log.symbol?.toUpperCase().includes('XAU');
        const simulatedClosePrice = Number((log.openPrice + dir * (isGold ? 2.5 : 0.0003)).toFixed(2));
        const mult = isGold ? 100 : 100000;
        const profit = Number(((simulatedClosePrice - log.openPrice) * dir * (log.lots || 0.01) * mult).toFixed(2));

        log.status = 'CLOSED';
        log.closePrice = simulatedClosePrice;
        log.closeTime = new Date();
        log.profit = profit;
        log.realizedProfit = profit;
        await log.save();
      }

      return NextResponse.json({
        success: true,
        message: `Closed all ${openLogs.length} open positions successfully.`,
      });
    }

    if (action === 'SIMULATE') {
      // Create a live simulated replicated trade in MongoDB for this copier
      const sym = symbol || 'XAUUSD';
      const orderType = type || (Math.random() > 0.5 ? 'BUY' : 'SELL');
      const price = openPrice || (sym === 'XAUUSD' ? 2735.40 : 1.0850);
      const volume = lots || 0.05;

      const sub = await (await import('@/models/Subscription')).default.findOne({
        copierUserId: user.userId,
        status: 'ACTIVE',
      }).populate('strategyId', 'traderName strategyTitle');

      const newLog = await TradeLog.create({
        subscriptionId: sub?._id,
        strategyId: sub?.strategyId?._id || sub?.strategyId,
        copierUserId: user.userId,
        symbol: sym,
        type: orderType,
        lots: volume,
        openPrice: price,
        masterTicket: 98000000 + Math.floor(Math.random() * 999999),
        copierTicket: 2600000000 + Math.floor(Math.random() * 9999999),
        openTime: new Date(),
        status: 'OPEN',
      });

      return NextResponse.json({
        success: true,
        message: `Simulated live trade replicated: ${orderType} ${sym} (${volume} lots)`,
        position: newLog,
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Action failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
