import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import PayoutRequest from '@/models/PayoutRequest';
import PlatformSettings, { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notifications';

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

export async function GET(req: NextRequest) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { error: 'Forbidden: Dedicated Admin login required' },
        { status: 403 }
      );
    }

    await connectToDatabase();

    const [usersDocs, payoutDocs, subsDocs, strategiesDocs, settings] = await Promise.all([
      User.find({ role: { $in: ['COPIER', 'TRADER'] } })
        .sort({ createdAt: -1 })
        .lean(),
      PayoutRequest.find({}).sort({ createdAt: -1 }).lean(),
      Subscription.find({}).sort({ createdAt: -1 }).lean(),
      Strategy.find({}).sort({ createdAt: -1 }).lean(),
      getPlatformSettings(),
    ]);

    const users = usersDocs.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      isSuspended: Boolean(u.isSuspended),
      walletBalance: u.walletBalance || 0,
      escrowBalance: u.escrowBalance || 0,
      totalWithdrawn: u.totalWithdrawn || 0,
      createdAt: u.createdAt ? u.createdAt.toISOString() : new Date().toISOString(),
    }));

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
      createdAt: p.createdAt ? p.createdAt.toISOString() : new Date().toISOString(),
      processedAt: p.processedAt ? p.processedAt.toISOString() : undefined,
    }));

    const subscriptions = subsDocs.map((s) => ({
      id: String(s._id),
      copierUserId: String(s.copierUserId),
      copierEmail: s.copierEmail,
      strategyId: String(s.strategyId),
      strategyTitle: s.strategyTitle,
      traderName: s.traderName,
      mt5Server: s.mt5Server,
      mt5Login: s.mt5Login,
      lotSize: s.lotSize,
      lotSizingMode: s.lotSizingMode,
      lotMultiplier: s.lotMultiplier,
      emergencyStopEquity: s.emergencyStopEquity,
      maxOpenTrades: s.maxOpenTrades,
      monthlyPrice: s.monthlyPrice,
      platformFee: s.platformFee,
      traderPayout: s.traderPayout,
      status: s.status,
      escrowStatus: s.escrowStatus || 'LOCKED',
      cycleNetProfit: s.cycleNetProfit || 0,
      refundedAt: s.refundedAt ? new Date(s.refundedAt).toISOString() : undefined,
      refundReason: s.refundReason,
      startDate: s.startDate.toISOString(),
      expiryDate: s.expiryDate.toISOString(),
      flutterwaveRef: s.flutterwaveRef,
    }));

    const strategies = strategiesDocs.map((s) => ({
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
      isFeatured: Boolean(s.isFeatured),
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
    }));

    return NextResponse.json({
      users,
      payoutRequests,
      subscriptions,
      strategies,
      settings,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load admin overview';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { error: 'Forbidden: Dedicated Admin login required' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    const body = await req.json();
    const { action } = body;

    // 1. APPROVE TRADER PAYOUT
    if (action === 'APPROVE_PAYOUT') {
      const { payoutId, adminNote } = body;
      const payout = await PayoutRequest.findById(payoutId);
      if (!payout) {
        return NextResponse.json({ error: 'Payout request not found' }, { status: 404 });
      }
      if (payout.status !== 'PENDING') {
        return NextResponse.json({ error: 'Payout request already processed' }, { status: 400 });
      }

      payout.status = 'PAID';
      payout.adminNote = adminNote || 'Approved and transferred to linked bank account';
      payout.processedAt = new Date();
      await payout.save();

      await User.findByIdAndUpdate(payout.traderUserId, {
        $inc: { totalWithdrawn: payout.amount },
      });

      await dispatchNotification({
        userId: payout.traderUserId,
        email: payout.traderEmail,
        title: '✅ Bank Payout Approved & Paid!',
        message: `Admin approved your withdrawal of $${payout.amount.toFixed(2)} and marked it paid to ${payout.bankName} (${payout.accountNumber}).`,
        traderName: payout.traderName,
        type: 'ESCROW_RELEASED',
        profit: payout.amount,
      });

      return NextResponse.json({
        success: true,
        message: `Marked $${payout.amount.toFixed(2)} payout as PAID for ${payout.traderName}.`,
      });
    }

    // 2. REJECT TRADER PAYOUT & RETURN TO WALLET
    if (action === 'REJECT_PAYOUT') {
      const { payoutId, adminNote } = body;
      const payout = await PayoutRequest.findById(payoutId);
      if (!payout) {
        return NextResponse.json({ error: 'Payout request not found' }, { status: 404 });
      }
      if (payout.status !== 'PENDING') {
        return NextResponse.json({ error: 'Payout request already processed' }, { status: 400 });
      }

      payout.status = 'REJECTED';
      payout.adminNote = adminNote || 'Returned to trader wallet by Admin';
      payout.processedAt = new Date();
      await payout.save();

      await User.findByIdAndUpdate(payout.traderUserId, {
        $inc: { walletBalance: payout.amount },
      });

      await dispatchNotification({
        userId: payout.traderUserId,
        email: payout.traderEmail,
        title: '↩️ Payout Request Returned to Wallet',
        message: `Your withdrawal request of $${payout.amount.toFixed(2)} was returned to your Withdraw-Only Wallet (${payout.adminNote}).`,
        traderName: payout.traderName,
        type: 'ESCROW_REFUNDED',
        profit: payout.amount,
      });

      return NextResponse.json({
        success: true,
        message: `Rejected payout and returned $${payout.amount.toFixed(2)} to ${payout.traderName}'s wallet.`,
      });
    }

    // 3. SUSPEND / UNSUSPEND USER ACCOUNT
    if (action === 'TOGGLE_SUSPEND_USER') {
      const { targetUserId } = body;
      const targetUser = await User.findById(targetUserId);
      if (!targetUser) {
        return NextResponse.json({ error: 'Target user not found' }, { status: 404 });
      }

      targetUser.isSuspended = !targetUser.isSuspended;
      await targetUser.save();

      return NextResponse.json({
        success: true,
        isSuspended: targetUser.isSuspended,
        message: targetUser.isSuspended
          ? `Suspended ${targetUser.name} (${targetUser.email}).`
          : `Reactivated ${targetUser.name} (${targetUser.email}).`,
      });
    }

    // 5. UPDATE GLOBAL PLATFORM SETTINGS
    if (action === 'UPDATE_PLATFORM_SETTINGS') {
      const platformFeePercent = Math.min(50, Math.max(0, Number(body.platformFeePercent ?? 10)));
      const maxCopiersPerTrader = Math.min(100, Math.max(1, Number(body.maxCopiersPerTrader ?? 5)));
      const maxAllowedDrawdownPercent = Math.min(
        80,
        Math.max(5, Number(body.maxAllowedDrawdownPercent ?? 30))
      );
      const minTrades90Days = Math.min(500, Math.max(1, Number(body.minTrades90Days ?? 20)));

      const updated = await PlatformSettings.findOneAndUpdate(
        { key: 'GLOBAL' },
        {
          key: 'GLOBAL',
          platformFeePercent,
          maxCopiersPerTrader,
          maxAllowedDrawdownPercent,
          minTrades90Days,
        },
        { upsert: true, new: true }
      );

      return NextResponse.json({
        success: true,
        settings: {
          platformFeePercent: updated.platformFeePercent,
          maxCopiersPerTrader: updated.maxCopiersPerTrader,
          maxAllowedDrawdownPercent: updated.maxAllowedDrawdownPercent,
          minTrades90Days: updated.minTrades90Days,
        },
        message: 'Global platform rules updated and saved to MongoDB.',
      });
    }

    return NextResponse.json({ error: 'Invalid admin action' }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Admin operation failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

