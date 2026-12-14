import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import { verifyToken } from '@/lib/auth';
import { decryptPassword } from '@/lib/crypto';
import {
  requestMT5OwnershipChallenge,
  verifyMT5OwnershipChallenge,
} from '@/lib/mt5';
import { dispatchNotification } from '@/lib/notifications';
import { findActiveTraderStrategy, formatStrategyDto } from '@/lib/strategyVerification';

async function handlePOST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    const authHeader = req.headers.get('authorization');
    const actualToken = token || (authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null);

    const user = actualToken ? verifyToken(actualToken) : null;
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (user.role !== 'TRADER') {
      return NextResponse.json(
        { error: 'Only Real Trader accounts can verify MT5 ownership.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '').toUpperCase().trim();
    if (action !== 'GENERATE' && action !== 'VERIFY') {
      return NextResponse.json(
        { error: 'Invalid action. Use GENERATE or VERIFY.' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const strategy = await findActiveTraderStrategy(
      user.userId,
      typeof body.strategyId === 'string' ? body.strategyId : undefined
    );
    if (!strategy) {
      return NextResponse.json(
        { error: 'Connect your Real MT5 account first before verifying ownership.' },
        { status: 404 }
      );
    }

    if (
      !strategy.encryptedInvestorPassword ||
      !strategy.iv ||
      !strategy.tag ||
      !strategy.mt5Server ||
      !strategy.mt5Login
    ) {
      return NextResponse.json(
        { error: 'MT5 credentials are missing. Please re-save your MT5 Login and Investor Password.' },
        { status: 400 }
      );
    }

    const decryptedPassword = decryptPassword(
      strategy.encryptedInvestorPassword,
      strategy.iv,
      strategy.tag
    );

    if (action === 'GENERATE') {
      const challenge = await requestMT5OwnershipChallenge({
        server: strategy.mt5Server,
        login: strategy.mt5Login,
        password: decryptedPassword,
      });

      if (!challenge.success || !challenge.symbol || challenge.targetPrice === undefined) {
        return NextResponse.json(
          {
            error:
              challenge.error ||
              'Failed to generate MT5 ownership challenge. Ensure MT5 worker is running and market is open.',
            marketClosed: Boolean(challenge.marketClosed),
          },
          { status: 400 }
        );
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
      strategy.ownershipVerified = false;
      strategy.probationStatus = 'OWNERSHIP_PENDING';
      strategy.ownershipChallenge = {
        symbol: challenge.symbol,
        orderType: 'BUY_LIMIT',
        volume: challenge.volume ?? 0.01,
        targetPrice: challenge.targetPrice,
        otpDigits: challenge.otpDigits || '000',
        brokerChallengeTime: challenge.brokerChallengeTime || Math.floor(now.getTime() / 1000),
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
      };
      await strategy.save();

      return NextResponse.json({
        success: true,
        message: `Ownership verification price generated for ${challenge.symbol}. Place a Buy Limit at ${challenge.targetPrice} in MT5, then click Verify Ownership.`,
        challenge: strategy.ownershipChallenge,
        strategy: formatStrategyDto(strategy.toObject(), true),
      });
    }

    // action === 'VERIFY'
    const existingChallenge = strategy.ownershipChallenge;
    if (!existingChallenge || !existingChallenge.symbol || !existingChallenge.targetPrice) {
      return NextResponse.json(
        { error: 'No active ownership challenge found. Click "Generate Verification Code" first.' },
        { status: 400 }
      );
    }

    if (existingChallenge.expiresAt && new Date() > new Date(existingChallenge.expiresAt)) {
      return NextResponse.json(
        { error: 'Verification code expired (30-min window). Generate a fresh code and try again.' },
        { status: 400 }
      );
    }

    const verifyRes = await verifyMT5OwnershipChallenge({
      server: strategy.mt5Server,
      login: strategy.mt5Login,
      password: decryptedPassword,
      symbol: existingChallenge.symbol,
      targetPrice: existingChallenge.targetPrice,
      brokerChallengeTime: existingChallenge.brokerChallengeTime,
    });

    if (!verifyRes.success || !verifyRes.verified) {
      return NextResponse.json(
        {
          error:
            verifyRes.error ||
            `Pending Buy Limit on ${existingChallenge.symbol} at ${existingChallenge.targetPrice} not detected yet.`,
        },
        { status: 400 }
      );
    }

    const now = new Date();
    const startBal = verifyRes.balance ?? strategy.balance ?? 0;
    const brokerStartUnix =
      verifyRes.brokerNow ?? existingChallenge.brokerChallengeTime ?? Math.floor(now.getTime() / 1000);

    strategy.ownershipVerified = true;
    strategy.ownershipVerifiedAt = now;
    strategy.verifiedStatus = 'PENDING_REVIEW';
    strategy.isPublic = false;
    strategy.probationStatus = 'MONITORING';
    strategy.probationStartedAt = now;
    strategy.probationBaselineBalance = startBal;
    strategy.initialBalance = startBal;
    strategy.balance = startBal;
    strategy.equity = verifyRes.equity ?? startBal;
    strategy.probationTradesCount = 0;
    strategy.probationNetProfit = 0;
    strategy.probationGainPercent = 0;
    strategy.totalTrades = 0;
    strategy.gainPercent = 0;
    strategy.winRatePercent = 0;
    strategy.drawdownPercent = 0;
    strategy.lastTrade = undefined;
    strategy.recentTrades = [];
    strategy.probationPassedAt = undefined;
    strategy.autoApproveAt = undefined;
    strategy.ownershipChallenge = {
      ...existingChallenge,
      brokerChallengeTime: brokerStartUnix,
    };

    await strategy.save();

    await dispatchNotification({
      userId: user.userId,
      email: user.email,
      title: '✅ MT5 Ownership Verified — Live Monitoring Started',
      message: `Ownership of MT5 #${strategy.mt5Login} (${strategy.mt5Server}) is confirmed! Phollo is now tracking your trades from $${startBal.toFixed(2)} baseline balance.`,
      traderName: strategy.traderName,
      type: 'TRADE_CLOSE',
    });

    return NextResponse.json({
      success: true,
      message: 'MT5 ownership verified! You can delete the pending order in MT5 now. Live verification tracking has started.',
      strategy: formatStrategyDto(strategy.toObject(), true),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Ownership verification failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const POST = withAudit(handlePOST);
