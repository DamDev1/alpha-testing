import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Strategy from '@/models/Strategy';
import Subscription from '@/models/Subscription';
import TradeLog from '@/models/TradeLog';
import PayoutRequest from '@/models/PayoutRequest';
import WalletTransaction from '@/models/WalletTransaction';
import { getPlatformSettings } from '@/models/PlatformSettings';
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

    // SETTLE 30-DAY WIN-GUARANTEE ESCROW
    if (action === 'SETTLE_30D_CYCLE') {
      if (!subscriptionId || !mongoose.Types.ObjectId.isValid(String(subscriptionId))) {
        return NextResponse.json({ error: 'Valid Subscription ID is required' }, { status: 400 });
      }

      const sub = await Subscription.findById(String(subscriptionId)).lean();
      if (!sub) {
        return NextResponse.json({ error: 'Subscription not found' }, { status: 404 });
      }

      const isAdmin = payload.role === 'ADMIN';
      const isOwningCopier = String(sub.copierUserId) === payload.userId;

      if (!isAdmin && !isOwningCopier) {
        return NextResponse.json(
          { error: 'Forbidden: Only Admin or the subscribing Copy Trader can claim a guarantee refund.' },
          { status: 403 }
        );
      }

      let resolvedDidWin = Boolean(didTraderWin);
      if (!isAdmin) {
        // Copiers can only claim a no-win guarantee refund after the 30-day cycle ends with <= 0 net profit
        resolvedDidWin = false;

        if (sub.expiryDate && new Date() < new Date(sub.expiryDate)) {
          return NextResponse.json(
            {
              error: `30-day win-guarantee period has not ended yet (ends ${new Date(sub.expiryDate).toLocaleDateString()}).`,
            },
            { status: 400 }
          );
        }

        const closedAgg = await TradeLog.aggregate([
          {
            $match: {
              subscriptionId: sub._id,
              status: 'CLOSED',
            },
          },
          {
            $group: {
              _id: null,
              netProfit: {
                $sum: {
                  $ifNull: ['$profit', { $ifNull: ['$realizedProfit', 0] }],
                },
              },
            },
          },
        ]);

        const netProfit = Number(closedAgg?.[0]?.netProfit || 0);
        if (netProfit > 0.01) {
          return NextResponse.json(
            {
              error: `This strategy finished your cycle in net profit (+$${netProfit.toFixed(2)}) and is not eligible for a no-win guarantee refund.`,
            },
            { status: 400 }
          );
        }
      }

      const result = await settleSubscriptionGuarantee(
        String(subscriptionId),
        resolvedDidWin,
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
      if (!Number.isFinite(fundAmount) || fundAmount < 5 || fundAmount > 100000) {
        return NextResponse.json(
          { error: 'Please enter a valid deposit amount ($5 - $100,000 USD).' },
          { status: 400 }
        );
      }

      const secretKey = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
      const currency = String(body.currency || 'USD').toUpperCase();
      const paidAmount = body.paidAmount ? Number(body.paidAmount) : fundAmount;
      let verifiedRef = '';

      if (secretKey) {
        if (!body.transaction_id) {
          return NextResponse.json(
            { error: 'Missing Flutterwave transaction_id for payment verification.' },
            { status: 400 }
          );
        }

        const txIdClean = encodeURIComponent(String(body.transaction_id).trim());
        let flwRes: Response;
        let flwData: { status?: string; message?: string; data?: { id?: number | string; status?: string; amount?: number; currency?: string } };
        try {
          flwRes = await fetch(
            `https://api.flutterwave.com/v3/transactions/${txIdClean}/verify`,
            {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${secretKey}`,
              },
            }
          );
          flwData = await flwRes.json();
        } catch {
          return NextResponse.json(
            { error: 'Could not reach Flutterwave verification gateway. Please retry.' },
            { status: 502 }
          );
        }

        if (!flwRes.ok || flwData.status !== 'success' || flwData.data?.status !== 'successful') {
          return NextResponse.json(
            { error: flwData.message || 'Payment verification failed at Flutterwave.' },
            { status: 400 }
          );
        }

        const flwCurrency = String(flwData.data.currency || '').toUpperCase();
        const flwPaid = Number(flwData.data.amount || 0);
        const settings = await getPlatformSettings();
        const expectedMin =
          flwCurrency === 'NGN'
            ? fundAmount * (settings.usdToNgnRate || 1600) * 0.98
            : fundAmount * 0.99;

        if ((flwCurrency !== 'USD' && flwCurrency !== 'NGN') || !Number.isFinite(flwPaid) || flwPaid < expectedMin) {
          return NextResponse.json(
            { error: 'Verified Flutterwave payment amount or currency does not match deposit request.' },
            { status: 400 }
          );
        }

        verifiedRef = `FLW-TX-${String(flwData.data.id || body.transaction_id)}`;
      } else {
        if (process.env.NODE_ENV === 'production') {
          return NextResponse.json(
            { error: 'Payment gateway is not configured on the server.' },
            { status: 503 }
          );
        }
        verifiedRef = String(body.paymentRef || body.tx_ref || `SANDBOX-DEP-${Date.now()}`);
      }

      const duplicateTx = await WalletTransaction.findOne({ reference: verifiedRef }).lean();
      if (duplicateTx) {
        return NextResponse.json(
          { error: 'This payment reference has already been credited to a wallet.' },
          { status: 409 }
        );
      }

      const updatedUser = await User.findByIdAndUpdate(
        user._id,
        { $inc: { walletBalance: fundAmount } },
        { new: true }
      );
      if (!updatedUser) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
      }

      const newBalance = Number((updatedUser.walletBalance || 0).toFixed(2));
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
        balanceAfter: newBalance,
        description: desc,
        reference: verifiedRef,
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
        walletBalance: newBalance,
        escrowBalance: updatedUser.escrowBalance || 0,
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

      const withdrawAmount =
        amount === undefined || amount === null
          ? Number(user.walletBalance || 0)
          : Number(amount);
      if (!Number.isFinite(withdrawAmount) || withdrawAmount <= 0 || withdrawAmount > (user.walletBalance || 0)) {
        return NextResponse.json(
          {
            error: `Insufficient unlocked balance ($${(user.walletBalance || 0).toFixed(2)} available).`,
          },
          { status: 400 }
        );
      }

      const traderStrategy = await Strategy.findOne({ userId: user._id })
        .sort({ createdAt: -1 })
        .lean();
      const rawBank = (user.payoutBank || traderStrategy?.payoutBank || '').trim();
      const rawAccount = (user.payoutAccount || traderStrategy?.payoutAccount || '').trim();
      const isPlaceholderBank =
        !rawBank || ['pending bank', 'default bank'].includes(rawBank.toLowerCase());
      const isPlaceholderAccount =
        !rawAccount || ['0000000000', 'pending account'].includes(rawAccount.toLowerCase());

      if (isPlaceholderBank || isPlaceholderAccount) {
        return NextResponse.json(
          {
            error:
              'Please configure your Payout Bank Name and Account Number in Account Settings before requesting a withdrawal.',
          },
          { status: 400 }
        );
      }

      const bankName = rawBank;
      const accountNumber = rawAccount;

      const debitedUser = await User.findOneAndUpdate(
        { _id: user._id, walletBalance: { $gte: withdrawAmount } },
        { $inc: { walletBalance: -withdrawAmount } },
        { new: true }
      );
      if (!debitedUser) {
        return NextResponse.json(
          {
            error: `Insufficient unlocked balance ($${(user.walletBalance || 0).toFixed(2)} available).`,
          },
          { status: 400 }
        );
      }
      const remainingBalance = Number((debitedUser.walletBalance || 0).toFixed(2));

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
        balanceAfter: remainingBalance,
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
        walletBalance: remainingBalance,
        escrowBalance: debitedUser.escrowBalance || 0,
        totalWithdrawn: debitedUser.totalWithdrawn || 0,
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
