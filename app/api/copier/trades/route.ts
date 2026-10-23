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

    // Query open trade logs for this copier user from MongoDB
    const logs = await TradeLog.find({
      copierUserId: user.userId,
      status: 'OPEN',
    })
      .sort({ createdAt: -1 })
      .populate('strategyId', 'traderName strategyTitle')
      .lean();

    const formatted = logs.map((log: any) => ({
      id: String(log._id),
      subscriptionId: String(log.subscriptionId || ''),
      strategyId: String(log.strategyId?._id || log.strategyId || ''),
      traderName: log.strategyId?.traderName || 'Master Trader',
      symbol: log.symbol,
      type: log.type,
      lots: log.lots,
      openPrice: log.openPrice,
      currentPrice: log.openPrice, // live tick or open
      floatingProfit: log.floatingProfit || 0,
      openTime: log.openTime ? new Date(log.openTime).toISOString().replace('T', ' ').slice(0, 19) : new Date().toISOString(),
      stopLoss: log.stopLoss,
      takeProfit: log.takeProfit,
    }));

    return NextResponse.json({ positions: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch trades';
    return NextResponse.json({ error: message, positions: [] }, { status: 500 });
  }
}
