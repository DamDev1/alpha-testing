import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { settleSubscriptionGuarantee } from '@/lib/escrow';
import { dispatchNotification } from '@/lib/notifications';

export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    await connectToDatabase();
    const user = await User.findById(payload.userId).lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({
      walletBalance: user.walletBalance || 0,
      escrowBalance: user.escrowBalance || 0,
      totalWithdrawn: user.totalWithdrawn || 0,
      role: user.role,
      notifications: user.notifications || [],
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch wallet';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = req.cookies.get('token')?.value;
    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    await connectToDatabase();
    const user = await User.findById(payload.userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const body = await req.json();
    const { action, amount, subscriptionId, didTraderWin, reason } = body;

    // 1. COPY TRADER FUNDS WALLET (Fund-Only, Cannot Withdraw)
    if (action === 'FUND_COPIER_WALLET') {
      if (user.role === 'TRADER') {
        return NextResponse.json(
          {
            error:
              'Real Traders cannot fund their wallet. Your Trader Wallet only increases when you earn payouts from connected subscribers.',
          },
          { status: 403 }
        );
      }

      const fundAmount = Number(amount);
      if (!fundAmount || fundAmount <= 0) {
        return NextResponse.json({ error: 'Please enter a valid deposit amount' }, { status: 400 });
      }

      user.walletBalance = Number(((user.walletBalance || 0) + fundAmount).toFixed(2));
      await user.save();

      await dispatchNotification({
        userId: String(user._id),
        email: user.email,
        title: '💳 Subscription Wallet Funded',
        message: `$${fundAmount.toFixed(2)} added to your Copy Trader Subscription Wallet. Use this balance to subscribe to Verified Traders with 30-Day Win-Guarantee protection.`,
        traderName: 'AlphaSync Wallet',
        type: 'SUB_RENEW',
        profit: fundAmount,
      });

      return NextResponse.json({
        success: true,
        walletBalance: user.walletBalance,
        escrowBalance: user.escrowBalance || 0,
        message: `Successfully funded $${fundAmount.toFixed(2)} to your Subscription Wallet!`,
      });
    }

    // 2. REAL TRADER WITHDRAWS EARNINGS (Withdraw-Only, Cannot Fund)
    if (action === 'WITHDRAW_TRADER_EARNINGS') {
      if (user.role !== 'TRADER') {
        return NextResponse.json(
          {
            error:
              'Copy Traders cannot withdraw from the Subscription Wallet. Wallet credits are used to subscribe to Verified Traders.',
          },
          { status: 403 }
        );
      }

      const withdrawAmount = Number(amount || user.walletBalance || 0);
      if (withdrawAmount <= 0 || withdrawAmount > (user.walletBalance || 0)) {
        return NextResponse.json(
          {
            error: `Insufficient unlocked balance ($${(user.walletBalance || 0).toFixed(2)} available). Escrowed subscriber fees unlock after completing a winning 30-day cycle.`,
          },
          { status: 400 }
        );
      }

      user.walletBalance = Number(((user.walletBalance || 0) - withdrawAmount).toFixed(2));
      user.totalWithdrawn = Number(((user.totalWithdrawn || 0) + withdrawAmount).toFixed(2));
      await user.save();

      await dispatchNotification({
        userId: String(user._id),
        email: user.email,
        title: '🏦 Trader Payout Withdrawal Dispatched',
        message: `Your withdrawal of $${withdrawAmount.toFixed(2)} from unlocked subscriber payouts has been initiated to your linked payout bank account.`,
        traderName: user.name,
        type: 'ESCROW_RELEASED',
        profit: withdrawAmount,
      });

      return NextResponse.json({
        success: true,
        walletBalance: user.walletBalance,
        escrowBalance: user.escrowBalance || 0,
        totalWithdrawn: user.totalWithdrawn,
        message: `Withdrawal of $${withdrawAmount.toFixed(2)} initiated to your payout bank!`,
      });
    }

    // 3. SETTLE 30-DAY WIN-GUARANTEE ESCROW (Win -> Release to Trader | No Win -> Refund to Copy Trader Wallet)
    if (action === 'SETTLE_30D_CYCLE') {
      if (!subscriptionId) {
        return NextResponse.json({ error: 'Subscription ID is required' }, { status: 400 });
      }

      const result = await settleSubscriptionGuarantee(
        String(subscriptionId),
        Boolean(didTraderWin),
        reason
      );

      const refreshedUser = await User.findById(user._id).lean();
      return NextResponse.json({
        ...result,
        walletBalance: refreshedUser?.walletBalance || 0,
        escrowBalance: refreshedUser?.escrowBalance || 0,
      });
    }

    return NextResponse.json({ error: 'Invalid wallet action' }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Wallet operation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

