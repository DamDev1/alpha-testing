import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import User from '@/models/User';
import Subscription from '@/models/Subscription';
import CopierAccount from '@/models/CopierAccount';
import { getUserWalletHistory } from '@/lib/walletHistory';

interface RouteContext {
  params: Promise<{ id: string }>;
}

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

export async function GET(req: NextRequest, context: RouteContext) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: 'Admin authorization required' }, { status: 403 });
    }

    const { id } = await context.params;
    await connectToDatabase();

    const s = await Strategy.findById(id).lean();
    if (!s) {
      return NextResponse.json({ error: 'Trader strategy not found' }, { status: 404 });
    }

    const traderUser = s.userId ? await User.findById(s.userId).lean() : null;

    // Fetch all Copy Traders subscribed to this Real Trader's strategy
    const rawSubs = await Subscription.find({ strategyId: String(s._id) })
      .populate('copierUserId', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const copierAccounts = await CopierAccount.find({
      connectedStrategyId: String(s._id),
    }).lean();

    const copierAccountMap = new Map<string, { initialBalance: number; balance: number; equity: number }>();
    for (const acc of copierAccounts) {
      copierAccountMap.set(`${acc.userId}:${acc.login}`, {
        initialBalance: acc.initialBalance || acc.balance || 0,
        balance: acc.balance || 0,
        equity: acc.equity || acc.balance || 0,
      });
    }

    const subscribers = rawSubs.map((sub) => {
      const populatedCopier = sub.copierUserId as unknown as {
        _id?: string;
        name?: string;
        email?: string;
      } | null;
      const copierIdStr = populatedCopier?._id
        ? String(populatedCopier._id)
        : String(sub.copierUserId);
      const copierName = populatedCopier?.name || 'Copy Trader';

      const liveAcc = copierAccountMap.get(`${copierIdStr}:${sub.mt5Login}`);
      const initialBalance = sub.initialBalance || liveAcc?.initialBalance || sub.currentBalance || 0;
      const currentBalance = liveAcc?.balance || sub.currentBalance || initialBalance || 0;
      const currentEquity = liveAcc?.equity || sub.currentEquity || currentBalance || 0;

      return {
        id: String(sub._id),
        copierUserId: copierIdStr,
        copierName,
        mt5Server: sub.mt5Server,
        mt5Login: sub.mt5Login,
        initialBalance,
        currentBalance,
        currentEquity,
        lotSize: sub.lotSize,
        lotSizingMode: sub.lotSizingMode || 'FIXED',
        lotMultiplier: sub.lotMultiplier ?? 1,
        monthlyPrice: sub.monthlyPrice,
        platformFee: sub.platformFee,
        traderPayout: sub.traderPayout,
        status: sub.status,
        startDate: sub.startDate ? new Date(sub.startDate).toISOString() : new Date().toISOString(),
        expiryDate: sub.expiryDate ? new Date(sub.expiryDate).toISOString() : new Date().toISOString(),
      };
    });

    const formattedStrategy = {
      id: String(s._id),
      userId: String(s.userId),
      traderName: s.traderName,
      traderEmail: traderUser?.email || '',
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
      isFeatured: Boolean(s.isFeatured),
      createdAt: s.createdAt ? new Date(s.createdAt).toISOString() : new Date().toISOString(),
      initialBalance: s.initialBalance || s.balance || 0,
      balance: s.balance || 0,
      equity: s.equity || s.balance || 0,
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

    const walletHistory = s.userId
      ? await getUserWalletHistory(String(s.userId), 'TRADER')
      : [];

    return NextResponse.json({
      strategy: formattedStrategy,
      subscribers,
      walletBalance: traderUser?.walletBalance || 0,
      totalWithdrawn: traderUser?.totalWithdrawn || 0,
      walletHistory,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load trader profile';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
