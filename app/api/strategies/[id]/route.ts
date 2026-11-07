import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params;
    await connectToDatabase();

    const s = await Strategy.findById(id).lean();
    if (!s) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    const formatted = {
      id: String(s._id),
      userId: String(s.userId),
      traderName: s.traderName,
      strategyTitle: s.strategyTitle,
      description: s.description,
      mt5Server: s.mt5Server,
      mt5Login: s.mt5Login,
      monthlyPrice: s.monthlyPrice,
      payoutBank: s.payoutBank,
      payoutAccount: s.payoutAccount,
      verifiedStatus: s.verifiedStatus,
      rejectionReason: s.rejectionReason,
      isPublic: s.isPublic ?? s.verifiedStatus === 'VERIFIED',
      isFeatured: s.isFeatured,
      createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : new Date().toISOString(),
      initialBalance: s.initialBalance || s.balance || 0,
      balance: s.balance || 0,
      equity: s.equity || 0,
      gainPercent: s.gainPercent || 0,
      drawdownPercent: s.drawdownPercent || 0,
      winRatePercent: s.winRatePercent || 0,
      totalTrades: s.totalTrades || 0,
      subscribersCount: s.subscribersCount || 0,
      auditScorecard: s.auditScorecard || undefined,
      lastTrade: s.lastTrade || null,
      recentTrades: s.recentTrades || [],
      reviews: s.reviews || [],
    };

    return NextResponse.json({ strategy: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
