import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy, { findConflictingStrategyByMT5 } from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();

    const url = new URL(req.url);
    const statusParam = url.searchParams.get('status')?.toLowerCase().trim();
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);
    const user = actualToken ? verifyToken(actualToken) : null;

    let filter: Record<string, unknown> = { verifiedStatus: 'VERIFIED' };

    if (user?.role === 'ADMIN') {
      if (statusParam === 'pending') {
        filter = { verifiedStatus: 'PENDING_REVIEW' };
      } else if (statusParam === 'verified') {
        filter = { verifiedStatus: 'VERIFIED' };
      } else if (statusParam === 'paused') {
        filter = { verifiedStatus: 'PAUSED' };
      } else if (statusParam === 'rejected') {
        filter = { verifiedStatus: 'REJECTED' };
      } else {
        // 'all' or no specific filter: Admin sees all strategies across the platform
        filter = {};
      }
    } else if (user?.userId && user.role === 'TRADER') {
      // Real Traders see verified public strategies PLUS their own strategy (even if PENDING_REVIEW / REJECTED / PAUSED)
      filter = {
        $or: [{ verifiedStatus: 'VERIFIED' }, { userId: user.userId }],
      };
    } else {
      filter = { verifiedStatus: 'VERIFIED' };
    }

    const strategies = await Strategy.find(filter)
      .select('-encryptedInvestorPassword -iv -tag -reviews')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = strategies.map((s) => {
      const canViewPrivate = Boolean(
        user && (user.role === 'ADMIN' || String(s.userId) === user.userId)
      );
      return {
        id: String(s._id),
        userId: String(s.userId),
        traderName: s.traderName,
        strategyTitle: s.strategyTitle,
        description: s.description,
        mt5Server: s.mt5Server,
        ...(canViewPrivate
          ? {
              mt5Login: s.mt5Login,
              payoutBank: s.payoutBank,
              payoutAccount: s.payoutAccount,
            }
          : {}),
        monthlyPrice: s.monthlyPrice,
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
      };
    });

    return NextResponse.json({ strategies: formatted });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch strategies';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
    }
    if (user.role !== 'TRADER') {
      return NextResponse.json(
        { error: 'Only Real Trader accounts can create a strategy.' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const body = await req.json();
    const {
      strategyTitle,
      description,
      mt5Server,
      mt5Login,
      monthlyPrice,
      payoutBank,
      payoutAccount,
    } = body;

    if (!strategyTitle || !description || !mt5Server || !mt5Login || !monthlyPrice) {
      return NextResponse.json(
        { error: 'Strategy title, description, MT5 server, MT5 login, and monthly price are required' },
        { status: 400 }
      );
    }

    const normalizedLogin = String(mt5Login).trim();
    const normalizedServer = String(mt5Server).trim();
    const conflict = await findConflictingStrategyByMT5(normalizedLogin, normalizedServer);
    if (conflict) {
      return NextResponse.json(
        {
          error: `MT5 account #${normalizedLogin} on '${normalizedServer}' is already registered to another strategy ("${conflict.strategyTitle}"). Each MT5 investor account can only be linked to one strategy.`,
        },
        { status: 409 }
      );
    }

    // Option 1 Rule: Always start as PENDING_REVIEW
    const newStrategy = await Strategy.create({
      userId: user.userId,
      traderName: user.name,
      strategyTitle,
      description,
      mt5Server: normalizedServer,
      mt5Login: normalizedLogin,
      monthlyPrice: Number(monthlyPrice),
      payoutBank: payoutBank || 'Default Bank',
      payoutAccount: payoutAccount || '0000000000',
      verifiedStatus: 'PENDING_REVIEW',
      subscribersCount: 0,
      gainPercent: 0,
      winRatePercent: 0,
      drawdownPercent: 0,
      totalTrades: 0,
    });

    return NextResponse.json(
      {
        success: true,
        strategy: {
          id: String(newStrategy._id),
          strategyTitle: newStrategy.strategyTitle,
          verifiedStatus: newStrategy.verifiedStatus,
          message: 'Strategy submitted for Admin review under Option 1 verification guidelines.',
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
