import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy, { findConflictingStrategyByMT5 } from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';
import {
  formatStrategyDto,
  promoteOverdueVerifiedStrategies,
} from '@/lib/strategyVerification';

export async function GET(req: NextRequest) {
  try {
    await connectToDatabase();
    await promoteOverdueVerifiedStrategies();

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
        filter = {};
      }
    } else if (user?.userId && user.role === 'TRADER') {
      filter = {
        $or: [{ verifiedStatus: 'VERIFIED' }, { userId: user.userId }],
      };
    }

    const strategies = await Strategy.find(filter)
      .select('-encryptedInvestorPassword -iv -tag -reviews')
      .sort({ createdAt: -1 })
      .lean();

    const formatted = strategies.map((s) => {
      const canViewPrivate = Boolean(
        user && (user.role === 'ADMIN' || String(s.userId) === user.userId)
      );
      return formatStrategyDto(s, canViewPrivate);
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

    // Block creating another strategy if an approved or pending strategy already exists
    const existingBlocking = await Strategy.findOne({
      userId: user.userId,
      verifiedStatus: { $in: ['VERIFIED', 'PENDING_REVIEW'] },
    })
      .select('_id strategyTitle verifiedStatus')
      .lean();
    if (existingBlocking) {
      return NextResponse.json(
        {
          error:
            existingBlocking.verifiedStatus === 'VERIFIED'
              ? `You already have an approved strategy ("${existingBlocking.strategyTitle}"). Only 1 live strategy is allowed per trader.`
              : `Your strategy ("${existingBlocking.strategyTitle}") is currently under verification. Please wait for approval or rejection before adding another.`,
        },
        { status: 409 }
      );
    }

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

    const allowDemoMt5 = process.env.ALLOW_DEMO_MT5 !== 'false';
    const normalizedLogin = String(mt5Login).trim();
    const normalizedServer = String(mt5Server).trim();
    if (
      !allowDemoMt5 &&
      (normalizedServer.toLowerCase().includes('demo') ||
        normalizedServer.toLowerCase().includes('contest'))
    ) {
      return NextResponse.json(
        { error: 'Only live MT5 broker accounts are supported. Please connect a live MT5 account.' },
        { status: 400 }
      );
    }

    const conflict = await findConflictingStrategyByMT5(normalizedLogin, normalizedServer);
    if (conflict) {
      return NextResponse.json(
        {
          error: `MT5 account #${normalizedLogin} on '${normalizedServer}' is already registered to another strategy ("${conflict.strategyTitle}"). Each MT5 investor account can only be linked to one strategy.`,
        },
        { status: 409 }
      );
    }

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
      probationStatus: 'OWNERSHIP_PENDING',
      ownershipVerified: false,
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
          message: 'Strategy created. Connect MT5 credentials and verify account ownership next.',
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
