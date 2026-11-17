import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import { verifyToken } from '@/lib/auth';
import { decryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const user = verifyToken(token);
    if (!user) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }
    if (user.role !== 'TRADER') {
      return NextResponse.json(
        { error: 'Only Real Trader accounts can sync strategy metrics.' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const strategy = await Strategy.findOne({ userId: user.userId });
    if (!strategy) {
      return NextResponse.json({ error: 'No strategy connected yet' }, { status: 404 });
    }

    if (
      !strategy.encryptedInvestorPassword ||
      !strategy.iv ||
      !strategy.tag ||
      !strategy.mt5Server ||
      !strategy.mt5Login
    ) {
      return NextResponse.json(
        { error: 'MT5 Investor credentials not found on strategy' },
        { status: 400 }
      );
    }

    const decryptedPassword = decryptPassword(
      strategy.encryptedInvestorPassword,
      strategy.iv,
      strategy.tag
    );

    const liveData = await verifyRealMT5Credentials(
      strategy.mt5Server,
      strategy.mt5Login,
      decryptedPassword
    );

    if (!liveData || !liveData.success) {
      return NextResponse.json(
        {
          error:
            liveData?.error ||
            'Could not reach MT5 broker server. Showing last saved database snapshot.',
        },
        { status: 502 }
      );
    }

    if (!strategy.initialBalance || strategy.initialBalance <= 0) {
      strategy.initialBalance = liveData.balance ?? strategy.balance ?? 0;
    }

    strategy.balance = liveData.balance ?? strategy.balance;
    strategy.equity = liveData.equity ?? strategy.equity;
    strategy.winRatePercent = liveData.winRatePercent ?? strategy.winRatePercent;
    strategy.totalTrades = liveData.totalTrades ?? strategy.totalTrades;
    strategy.gainPercent = liveData.gainPercent ?? strategy.gainPercent;
    strategy.drawdownPercent = liveData.drawdownPercent ?? strategy.drawdownPercent;

    if (liveData.lastTrade) {
      strategy.lastTrade = liveData.lastTrade;
    }
    if (Array.isArray(liveData.recentTrades) && liveData.recentTrades.length > 0) {
      strategy.recentTrades = liveData.recentTrades;
    }
    if (liveData.auditScorecard) {
      strategy.auditScorecard = liveData.auditScorecard;
    }

    await strategy.save();

    await Strategy.updateMany(
      { mt5Login: strategy.mt5Login, mt5Server: strategy.mt5Server },
      {
        $set: {
          balance: strategy.balance,
          equity: strategy.equity,
          winRatePercent: strategy.winRatePercent,
          totalTrades: strategy.totalTrades,
          gainPercent: strategy.gainPercent,
          drawdownPercent: strategy.drawdownPercent,
          lastTrade: strategy.lastTrade,
          recentTrades: strategy.recentTrades,
          auditScorecard: strategy.auditScorecard,
        },
      }
    );

    return NextResponse.json({
      success: true,
      initialBalance: strategy.initialBalance,
      balance: strategy.balance,
      equity: strategy.equity,
      totalTrades: strategy.totalTrades,
      winRatePercent: strategy.winRatePercent,
      gainPercent: strategy.gainPercent,
      drawdownPercent: strategy.drawdownPercent,
      lastTrade: strategy.lastTrade,
      recentTrades: strategy.recentTrades,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to sync MT5 strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

