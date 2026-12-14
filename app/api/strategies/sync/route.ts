import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { decryptPassword } from '@/lib/crypto';
import { verifyRealMT5Credentials } from '@/lib/mt5';
import { ensureUserFleetRoomsRunning, isFleetExecutionEnabled } from '@/lib/fleet';
import {
  applyProbationProgress,
  findActiveTraderStrategy,
  formatStrategyDto,
  promoteOverdueVerifiedStrategies,
} from '@/lib/strategyVerification';

async function handlePOST(req: NextRequest) {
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

    const body = await req.json().catch(() => ({}));
    await connectToDatabase();
    await promoteOverdueVerifiedStrategies();

    const strategy = await findActiveTraderStrategy(
      user.userId,
      typeof body?.strategyId === 'string' ? body.strategyId : undefined
    );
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

    const sinceUnix = strategy.ownershipVerified
      ? strategy.ownershipChallenge?.brokerChallengeTime ||
        Math.floor(
          (strategy.probationStartedAt || strategy.ownershipVerifiedAt || strategy.createdAt).getTime() /
            1000
        )
      : undefined;

    const baselineBalance =
      strategy.probationBaselineBalance || strategy.initialBalance || strategy.balance || 0;

    const liveData = await verifyRealMT5Credentials(
      strategy.mt5Server,
      strategy.mt5Login,
      decryptedPassword,
      sinceUnix !== undefined ? { sinceUnix, baselineBalance } : undefined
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

    if (sinceUnix !== undefined && liveData.closedTradesCount !== undefined) {
      const settings = await getPlatformSettings();
      await applyProbationProgress(
        strategy,
        {
          closedTradesCount: liveData.closedTradesCount,
          netProfit: liveData.netProfit ?? 0,
          gainPercent: liveData.gainPercent ?? 0,
          winRatePercent: liveData.winRatePercent ?? 0,
          drawdownPercent: liveData.drawdownPercent ?? 0,
          balance: liveData.balance ?? strategy.balance ?? 0,
          equity: liveData.equity ?? strategy.equity ?? 0,
          lastTrade: liveData.lastTrade,
          recentTrades: liveData.recentTrades,
        },
        settings
      );
    } else {
      strategy.balance = liveData.balance ?? strategy.balance;
      strategy.equity = liveData.equity ?? strategy.equity;
      strategy.drawdownPercent = liveData.drawdownPercent ?? strategy.drawdownPercent;
    }

    await strategy.save();

    if (isFleetExecutionEnabled()) {
      void ensureUserFleetRoomsRunning(user.userId, 'TRADER').catch(() => null);
    }

    return NextResponse.json({
      success: true,
      ...formatStrategyDto(strategy.toObject(), true),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to sync strategy MT5 data';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
