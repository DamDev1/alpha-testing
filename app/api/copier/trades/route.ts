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

    // 1. Fetch live snapshot from worker if available
    let snapshot: any = null;
    try {
      snapshot = await mongoose.connection.db?.collection('copier_snapshots')?.findOne({
        copierUserId: new mongoose.Types.ObjectId(user.userId),
      });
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

    // 3. Format positions from live snapshot (includes personal manual trades)
    let positions: any[] = [];
    if (snapshot && Array.isArray(snapshot.positions) && snapshot.positions.length > 0) {
      positions = snapshot.positions.map((pos: any) => {
        const matchedLog = openLogMapByCopierTicket[pos.ticket] || null;
        const traderName = matchedLog?.strategyId?.traderName || (pos.isAlphaSync ? 'Master Trader' : 'Personal Manual Trade');
        const strategyTitle = matchedLog?.strategyId?.strategyTitle || (pos.isAlphaSync ? 'Copied Strategy' : 'Manual MT5 Order');

        return {
          id: String(pos.ticket),
          ticket: pos.ticket,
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

    const history = closedLogs.map((log: any) => ({
      id: String(log._id),
      ticket: log.copierTicket || 0,
      traderName: log.strategyId?.traderName || 'Master Trader',
      strategyTitle: log.strategyId?.strategyTitle || 'Copied Strategy',
      symbol: log.symbol,
      type: log.type,
      lots: log.lots,
      openPrice: log.openPrice,
      closePrice: log.closePrice || log.openPrice,
      profit: log.profit !== undefined ? log.profit : Number(((log.closePrice - log.openPrice) * (log.type === 'BUY' ? 1 : -1) * (log.lots * 100)).toFixed(2)),
      openTime: log.openTime ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19) : '',
      closeTime: log.closeTime ? new Date(log.closeTime).toISOString().replace('T', ' ').slice(0, 19) : '',
      isAlphaSync: true,
    }));

    return NextResponse.json({ positions, history });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch trades';
    return NextResponse.json({ error: message, positions: [], history: [] }, { status: 500 });
  }
}
