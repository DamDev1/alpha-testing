import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Strategy from '@/models/Strategy';
import PayoutRequest from '@/models/PayoutRequest';
import WalletTransaction from '@/models/WalletTransaction';
import { verifyToken } from '@/lib/auth';
import { settleSubscriptionGuarantee } from '@/lib/escrow';
import { dispatchNotification } from '@/lib/notifications';
import { getUserWalletHistory } from '@/lib/walletHistory';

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

    if (payload.role === 'ADMIN' && payload.userId === 'admin_master') {
      return NextResponse.json({
        walletBalance: 0,
        escrowBalance: 0,
        totalWithdrawn: 0,
        role: 'ADMIN',
        notifications: [],
        payoutRequests: [],
        walletHistory: [],
      });
    }

    const user = await User.findById(payload.userId).lean();
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const payoutDocs =
      user.role === 'TRADER'
        ? await PayoutRequest.find({ traderUserId: String(user._id) })
            .sort({ createdAt: -1 })
            .limit(20)
            .lean()
        : [];

    const payoutRequests = payoutDocs.map((p) => ({
      id: String(p._id),
      traderUserId: p.traderUserId,
      traderName: p.traderName,
      traderEmail: p.traderEmail,
      amount: p.amount,
      bankName: p.bankName,
      accountNumber: p.accountNumber,
      status: p.status,
      adminNote: p.adminNote,
      createdAt: p.createdAt.toISOString(),
      processedAt: p.processedAt ? p.processedAt.toISOString() : undefined,
    }));

    const walletHistory = await getUserWalletHistory(
      String(user._id),
      user.role === 'TRADER' ? 'TRADER' : 'COPIER'
    );

    return NextResponse.json({
      walletBalance: user.walletBalance || 0,
      escrowBalance: user.escrowBalance || 0,
      totalWithdrawn: user.totalWithdrawn || 0,
      role: user.role,
      notifications: user.notifications || [],
      payoutRequests,
      walletHistory,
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

    const body = await req.json();
    const { action, amount, subscriptionId, didTraderWin, reason } = body;

    // SETTLE 30-DAY WIN-GUARANTEE ESCROW (Can be triggered by Admin, Trader, or Copier)
    if (action === 'SETTLE_30D_CYCLE') {
      if (!subscriptionId) {
        return NextResponse.json({ error: 'Subscription ID is required' }, { status: 400 });
      }

      const result = await settleSubscriptionGuarantee(
        String(subscriptionId),
        Boolean(didTraderWin),
        reason
      );

      if (payload.userId === 'admin_master') {
        return NextResponse.json({
          ...result,
          walletBalance: 0,
          escrowBalance: 0,
        });
      }

      const refreshedUser = await User.findById(payload.userId).lean();
      return NextResponse.json({
        ...result,
        walletBalance: refreshedUser?.walletBalance || 0,
        escrowBalance: refreshedUser?.escrowBalance || 0,
      });
    }

    const user = await User.findById(payload.userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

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

      const secretKey = process.env.FLUTTERWAVE_SECRET_KEY;
      if (secretKey && secretKey.trim().length > 0 && body.transaction_id) {
        try {
          const flwRes = await fetch(
            `https://api.flutterwave.com/v3/transactions/${body.transaction_id}/verify`,
            {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${secretKey.trim()}`,
              },
            }
          );
          const flwData = await flwRes.json();
          if (!flwRes.ok || flwData.status !== 'success' || flwData.data?.status !== 'successful') {
            return NextResponse.json(
              { error: flwData.message || 'Payment verification failed at Flutterwave' },
              { status: 400 }
            );
          }
        } catch (err: unknown) {
          console.warn('Flutterwave API verification warning:', err);
        }
      }

      user.walletBalance = Number(((user.walletBalance || 0) + fundAmount).toFixed(2));
      await user.save();

      const currency = body.currency || 'USD';
      const paidAmount = body.paidAmount ? Number(body.paidAmount) : fundAmount;
      const refId = body.paymentRef || body.tx_ref || `FLW-DEP-${Date.now()}`;
      const desc =
        currency === 'NGN'
          ? `Funded Subscription Wallet via Flutterwave (₦${paidAmount.toLocaleString()} NGN → $${fundAmount.toFixed(2)} USD)`
          : `Funded Subscription Wallet via Flutterwave ($${fundAmount.toFixed(2)} USD)`;

      await WalletTransaction.create({
        userId: String(user._id),
        userRole: 'COPIER',
        type: 'DEPOSIT',
        direction: 'CREDIT',
        amount: fundAmount,
        balanceAfter: user.walletBalance,
        description: desc,
        reference: refId,
        status: 'COMPLETED',
      });

      await dispatchNotification({
        userId: String(user._id),
        email: user.email,
        title: '💳 Subscription Wallet Funded',
        message: `$${fundAmount.toFixed(2)} added to your Copy Trader Subscription Wallet. Use this balance to subscribe to Verified Traders.`,
        traderName: 'AlphaSync Wallet',
        type: 'SUB_RENEW',
        profit: fundAmount,
      });

      const walletHistory = await getUserWalletHistory(String(user._id), 'COPIER');

      return NextResponse.json({
        success: true,
        walletBalance: user.walletBalance,
        escrowBalance: user.escrowBalance || 0,
        walletHistory,
        message: `Successfully funded $${fundAmount.toFixed(2)} to your Subscription Wallet!`,
      });
    }

    // 2. REAL TRADER REQUESTS WITHDRAWAL (Creates Pending PayoutRequest for Admin Approval)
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
            error: `Insufficient unlocked balance ($${(user.walletBalance || 0).toFixed(2)} available).`,
          },
          { status: 400 }
        );
      }

      const traderStrategy = await Strategy.findOne({ userId: user._id }).lean();
      const bankName = traderStrategy?.payoutBank || body.bankName || 'Linked Bank';
      const accountNumber = traderStrategy?.payoutAccount || body.accountNumber || 'Pending Account';

      if (
        !traderStrategy?.payoutBank ||
        traderStrategy.payoutBank === 'Pending Bank' ||
        !traderStrategy?.payoutAccount ||
        traderStrategy.payoutAccount === '0000000000'
      ) {
        return NextResponse.json(
          {
            error:
              'Please configure your Payout Bank Name and Account Number in Strategy Settings before requesting a withdrawal.',
          },
          { status: 400 }
        );
      }

      user.walletBalance = Number(((user.walletBalance || 0) - withdrawAmount).toFixed(2));
      await user.save();

      const payoutReq = await PayoutRequest.create({
        traderUserId: String(user._id),
        traderName: traderStrategy?.traderName || user.name,
        traderEmail: user.email,
        amount: withdrawAmount,
        bankName,
        accountNumber,
        status: 'PENDING',
      });

      await WalletTransaction.create({
        userId: String(user._id),
        userRole: 'TRADER',
        type: 'WITHDRAWAL_REQUEST',
        direction: 'DEBIT',
        amount: withdrawAmount,
        balanceAfter: user.walletBalance,
        description: `Withdrawal requested to ${bankName} (${accountNumber})`,
        reference: `PAYOUT-${String(payoutReq._id)}`,
        status: 'PENDING',
      });

      await dispatchNotification({
        userId: String(user._id),
        email: user.email,
        title: '🏦 Payout Withdrawal Request Submitted',
        message: `Your withdrawal request for $${withdrawAmount.toFixed(2)} to ${bankName} (${accountNumber}) has been submitted to the Admin Payout Queue.`,
        traderName: user.name,
        type: 'ESCROW_RELEASED',
        profit: withdrawAmount,
      });

      const walletHistory = await getUserWalletHistory(String(user._id), 'TRADER');

      return NextResponse.json({
        success: true,
        walletBalance: user.walletBalance,
        escrowBalance: user.escrowBalance || 0,
        totalWithdrawn: user.totalWithdrawn || 0,
        payoutRequestId: String(payoutReq._id),
        walletHistory,
        message: `Withdrawal request of $${withdrawAmount.toFixed(2)} submitted for Admin payout approval!`,
      });
    }

    return NextResponse.json({ error: 'Invalid wallet action' }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Wallet operation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
