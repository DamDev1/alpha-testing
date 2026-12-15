import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import User from '@/models/User';
import Subscription from '@/models/Subscription';
import Strategy from '@/models/Strategy';
import PayoutRequest from '@/models/PayoutRequest';
import PlatformSettings, { getPlatformSettings } from '@/models/PlatformSettings';
import { verifyToken } from '@/lib/auth';
import { dispatchNotification } from '@/lib/notifications';
import {
  PlatformUpdateEmailMode,
  sendPlatformUpdateBroadcast,
} from '@/lib/email';
import { UserRole } from '@/types';
import {
  formatStrategyDto,
  promoteOverdueVerifiedStrategies,
} from '@/lib/strategyVerification';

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

async function handleGET(req: NextRequest) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { error: 'Forbidden: Dedicated Admin login required' },
        { status: 403 }
      );
    }

    await connectToDatabase();
    await promoteOverdueVerifiedStrategies();

    const url = new URL(req.url);
    const pageRaw = Number(url.searchParams.get('page') || 1);
    const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
    const limitParam = url.searchParams.get('limit');
    const parsedLimit = limitParam ? Number(limitParam) : 2000;
    const effectiveLimit =
      limitParam && Number.isFinite(parsedLimit)
        ? Math.min(500, Math.max(1, Math.floor(parsedLimit)))
        : 2000;
    const skip = (page - 1) * effectiveLimit;

    const [
      usersDocs,
      payoutDocs,
      subsDocs,
      strategiesDocs,
      settings,
      totalUsers,
      totalPayouts,
      totalSubscriptions,
      totalStrategies,
    ] = await Promise.all([
      User.find({ role: { $in: ['COPIER', 'TRADER'] } })
        .select('-password -notifications -mt5Account')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(effectiveLimit)
        .lean(),
      PayoutRequest.find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(effectiveLimit)
        .lean(),
      Subscription.find({})
        .select('-encryptedPassword -iv -tag')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(effectiveLimit)
        .lean(),
      Strategy.find({})
        .select('-encryptedInvestorPassword -iv -tag -fleetSyncKey -reviews')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(effectiveLimit)
        .lean(),
      getPlatformSettings(),
      User.countDocuments({ role: { $in: ['COPIER', 'TRADER'] } }),
      PayoutRequest.countDocuments({}),
      Subscription.countDocuments({}),
      Strategy.countDocuments({}),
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

    const strategies = strategiesDocs.map((s) => formatStrategyDto(s, true));

    return NextResponse.json({
      users,
      payoutRequests,
      subscriptions,
      strategies,
      settings,
      counts: {
        users: totalUsers,
        payoutRequests: totalPayouts,
        subscriptions: totalSubscriptions,
        strategies: totalStrategies,
      },
      pagination: {
        page,
        limit: effectiveLimit,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load admin overview';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePOST(req: NextRequest) {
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

    // 5. UPDATE ANNOUNCEMENT / SYSTEM UPDATE LOCKOUT & MAINTENANCE EMAILS
    if (action === 'UPDATE_ANNOUNCEMENT') {
      const announcementEnabled = Boolean(body.announcementEnabled);
      const announcementTitle = String(body.announcementTitle ?? '').trim().slice(0, 120);
      const announcementMessage = String(body.announcementMessage ?? '').trim().slice(0, 500);
      const rawTone = String(body.announcementTone ?? 'warning').toLowerCase();
      const announcementTone =
        rawTone === 'info' || rawTone === 'success' || rawTone === 'warning'
          ? rawTone
          : 'warning';
      const sendEmailToUsers = Boolean(body.sendEmailToUsers);
      const rawEmailMode = String(body.emailMode ?? '').toUpperCase();

      if (announcementEnabled && !announcementMessage) {
        return NextResponse.json(
          { error: 'Please enter a message before turning on the update lockout screen.' },
          { status: 400 }
        );
      }

      const updated = await PlatformSettings.findOneAndUpdate(
        { key: 'GLOBAL' },
        {
          $set: {
            key: 'GLOBAL',
            announcementEnabled,
            announcementTitle,
            announcementMessage,
            announcementTone,
            announcementUpdatedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      );

      let emailStats: {
        totalRecipients: number;
        deliveredCount: number;
        failedCount: number;
        error?: string;
      } | null = null;

      if (sendEmailToUsers) {
        const mode: PlatformUpdateEmailMode =
          rawEmailMode === 'MAINTENANCE' ||
          rawEmailMode === 'UPDATE_COMPLETE' ||
          rawEmailMode === 'NOTICE'
            ? (rawEmailMode as PlatformUpdateEmailMode)
            : !announcementEnabled
              ? 'UPDATE_COMPLETE'
              : announcementTone === 'warning'
                ? 'MAINTENANCE'
                : announcementTone === 'success'
                  ? 'UPDATE_COMPLETE'
                  : 'NOTICE';

        const emailTitle =
          mode === 'UPDATE_COMPLETE' && !announcementEnabled
            ? 'Phollo is Back Online'
            : announcementTitle ||
              (mode === 'MAINTENANCE'
                ? 'Scheduled Maintenance Underway'
                : 'Platform Update from Phollo');

        const emailMessage =
          mode === 'UPDATE_COMPLETE' && !announcementEnabled
            ? 'Maintenance is complete and Phollo is live again. Open My Agents (or My Strategy for Leaders) and tap Start Agent if your MT5 shows offline.'
            : announcementMessage ||
              'Phollo is currently performing a quick platform update. Please check back in a few minutes.';

        const activeUsers = await User.find({
          role: { $in: ['COPIER', 'TRADER'] },
          isSuspended: { $ne: true },
        })
          .select('name email role')
          .lean();

        emailStats = await sendPlatformUpdateBroadcast({
          recipients: activeUsers.map((u) => ({
            email: u.email,
            name: u.name,
            role: u.role as UserRole,
          })),
          title: emailTitle,
          message: emailMessage,
          mode,
        });
      }

      const baseMsg = announcementEnabled
        ? 'Site locked for update/maintenance.'
        : 'Site unlocked and open to users.';
      const emailSummary = emailStats
        ? emailStats.totalRecipients === 0
          ? ' No active users to email.'
          : emailStats.failedCount === 0
            ? ` Emailed ${emailStats.deliveredCount} user${emailStats.deliveredCount === 1 ? '' : 's'}.`
            : ` Emailed ${emailStats.deliveredCount}/${emailStats.totalRecipients} users (${emailStats.failedCount} failed${emailStats.error ? `: ${emailStats.error}` : ''}).`
        : '';

      return NextResponse.json({
        success: true,
        settings: {
          platformFeePercent: updated.platformFeePercent,
          maxCopiersPerTrader: updated.maxCopiersPerTrader,
          maxAllowedDrawdownPercent: updated.maxAllowedDrawdownPercent,
          minProbationTrades: updated.minProbationTrades,
          minProbationGainPercent: updated.minProbationGainPercent,
          autoApproveAfterHours: updated.autoApproveAfterHours,
          minTrades90Days: updated.minProbationTrades,
          syncAgentMonthlyPrice: updated.syncAgentMonthlyPrice ?? 10,
          announcementEnabled: Boolean(updated.announcementEnabled),
          announcementTitle: updated.announcementTitle || '',
          announcementMessage: updated.announcementMessage || '',
          announcementTone: updated.announcementTone || 'warning',
          announcementUpdatedAt: updated.announcementUpdatedAt?.toISOString(),
        },
        ...(emailStats ? { emailStats } : {}),
        message: `${baseMsg}${emailSummary}`,
      });
    }

    // 5b. SEND STANDALONE PLATFORM UPDATE / MAINTENANCE EMAIL WITHOUT LOCKING SITE
    if (action === 'SEND_PLATFORM_UPDATE_EMAIL') {
      const title = String(body.announcementTitle ?? '').trim().slice(0, 120);
      const message = String(body.announcementMessage ?? '').trim().slice(0, 500);
      const rawTone = String(body.announcementTone ?? 'warning').toLowerCase();
      const rawMode = String(body.emailMode ?? '').toUpperCase();

      if (!message) {
        return NextResponse.json(
          { error: 'Please write a message before emailing users.' },
          { status: 400 }
        );
      }

      const mode: PlatformUpdateEmailMode =
        rawMode === 'MAINTENANCE' ||
        rawMode === 'UPDATE_COMPLETE' ||
        rawMode === 'NOTICE'
          ? (rawMode as PlatformUpdateEmailMode)
          : rawTone === 'warning'
            ? 'MAINTENANCE'
            : rawTone === 'success'
              ? 'UPDATE_COMPLETE'
              : 'NOTICE';

      const activeUsers = await User.find({
        role: { $in: ['COPIER', 'TRADER'] },
        isSuspended: { $ne: true },
      })
        .select('name email role')
        .lean();

      const emailStats = await sendPlatformUpdateBroadcast({
        recipients: activeUsers.map((u) => ({
          email: u.email,
          name: u.name,
          role: u.role as UserRole,
        })),
        title:
          title ||
          (mode === 'MAINTENANCE'
            ? 'Scheduled Maintenance Notice'
            : mode === 'UPDATE_COMPLETE'
              ? 'Phollo Update Complete'
              : 'Platform Update from Phollo'),
        message,
        mode,
      });

      return NextResponse.json({
        success: true,
        emailStats,
        message:
          emailStats.totalRecipients === 0
            ? 'No active Copiers or Leaders found to email.'
            : emailStats.failedCount === 0
              ? `Update email sent to ${emailStats.deliveredCount} active user${emailStats.deliveredCount === 1 ? '' : 's'}.`
              : `Sent to ${emailStats.deliveredCount}/${emailStats.totalRecipients} users (${emailStats.failedCount} failed${emailStats.error ? `: ${emailStats.error}` : ''}).`,
      });
    }

    // 6. UPDATE GLOBAL PLATFORM SETTINGS
    if (action === 'UPDATE_PLATFORM_SETTINGS') {
      const platformFeePercent = Math.min(50, Math.max(0, Number(body.platformFeePercent ?? 10)));
      const maxCopiersPerTrader = Math.min(10000, Math.max(1, Number(body.maxCopiersPerTrader ?? 5)));
      const maxAllowedDrawdownPercent = Math.min(
        80,
        Math.max(5, Number(body.maxAllowedDrawdownPercent ?? 30))
      );
      const minProbationTrades = Math.min(
        100,
        Math.max(1, Number(body.minProbationTrades ?? body.minTrades90Days ?? 3))
      );
      const minProbationGainPercent = Math.min(
        500,
        Math.max(1, Number(body.minProbationGainPercent ?? 10))
      );
      const autoApproveAfterHours = Math.min(
        168,
        Math.max(1, Number(body.autoApproveAfterHours ?? 24))
      );
      const syncAgentMonthlyPrice = Math.min(
        500,
        Math.max(1, Number(body.syncAgentMonthlyPrice ?? 10))
      );

      const updateFields: Record<string, unknown> = {
        key: 'GLOBAL',
        platformFeePercent,
        maxCopiersPerTrader,
        maxAllowedDrawdownPercent,
        minProbationTrades,
        minProbationGainPercent,
        autoApproveAfterHours,
        minTrades90Days: minProbationTrades,
        syncAgentMonthlyPrice,
      };

      if (body.announcementEnabled !== undefined) {
        updateFields.announcementEnabled = Boolean(body.announcementEnabled);
        updateFields.announcementUpdatedAt = new Date();
      }
      if (body.announcementTitle !== undefined) {
        updateFields.announcementTitle = String(body.announcementTitle).trim().slice(0, 120);
      }
      if (body.announcementMessage !== undefined) {
        updateFields.announcementMessage = String(body.announcementMessage).trim().slice(0, 500);
      }
      if (body.announcementTone !== undefined) {
        const t = String(body.announcementTone).toLowerCase();
        if (t === 'info' || t === 'warning' || t === 'success') {
          updateFields.announcementTone = t;
        }
      }

      const updated = await PlatformSettings.findOneAndUpdate(
        { key: 'GLOBAL' },
        { $set: updateFields },
        { upsert: true, new: true }
      );

      return NextResponse.json({
        success: true,
        settings: {
          platformFeePercent: updated.platformFeePercent,
          maxCopiersPerTrader: updated.maxCopiersPerTrader,
          maxAllowedDrawdownPercent: updated.maxAllowedDrawdownPercent,
          minProbationTrades: updated.minProbationTrades,
          minProbationGainPercent: updated.minProbationGainPercent,
          autoApproveAfterHours: updated.autoApproveAfterHours,
          minTrades90Days: updated.minProbationTrades,
          syncAgentMonthlyPrice: updated.syncAgentMonthlyPrice ?? 10,
          announcementEnabled: Boolean(updated.announcementEnabled),
          announcementTitle: updated.announcementTitle || '',
          announcementMessage: updated.announcementMessage || '',
          announcementTone: updated.announcementTone || 'warning',
          announcementUpdatedAt: updated.announcementUpdatedAt?.toISOString(),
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

export const GET = withAudit(handleGET);
export const POST = withAudit(handlePOST);
