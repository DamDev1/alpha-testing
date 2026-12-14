import { withAudit } from '@/lib/audit';
import { NextRequest, NextResponse } from 'next/server';
import connectToDatabase from '@/lib/mongodb';
import Strategy from '@/models/Strategy';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { decryptPassword } from '@/lib/crypto';
import { dispatchNotification } from '@/lib/notifications';
import { sendStrategyDecisionEmail } from '@/lib/email';
import { triggerStrategyCircuitBreaker } from '@/lib/escrow';
import {
  deprovisionMasterContainer,
  generateFleetSyncKey,
  isFleetExecutionEnabled,
  provisionMasterContainer,
} from '@/lib/fleet';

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

async function handleAdminAction(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { error: 'Forbidden: Dedicated Admin login required' },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const body = await req.json();
    const { action, rejectionReason } = body;

    if (!action || !['APPROVE', 'REJECT', 'PAUSE', 'TOGGLE_FEATURED'].includes(action)) {
      return NextResponse.json(
        { error: 'Action must be APPROVE, REJECT, PAUSE, or TOGGLE_FEATURED' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    if (action === 'TOGGLE_FEATURED') {
      const existing = await Strategy.findById(id);
      if (!existing) {
        return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
      }
      existing.isFeatured = !existing.isFeatured;
      await existing.save();

      return NextResponse.json({
        success: true,
        strategy: {
          id: String(existing._id),
          strategyTitle: existing.strategyTitle,
          verifiedStatus: existing.verifiedStatus,
          isPublic: existing.isPublic,
          isFeatured: existing.isFeatured,
          traderName: existing.traderName,
        },
      });
    }

    if (action === 'PAUSE') {
      const reason =
        rejectionReason ||
        'Max drawdown exceeded 30% safety threshold — Strategy auto-paused and active copiers refunded';
      const cbResult = await triggerStrategyCircuitBreaker(id, reason);
      if (!cbResult.paused) {
        return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
      }

      const pausedStrategy = await Strategy.findById(id).lean();
      return NextResponse.json({
        success: true,
        refundedCount: cbResult.refundedCount,
        totalRefundedUsd: cbResult.totalRefundedUsd,
        strategy: pausedStrategy
          ? {
              id: String(pausedStrategy._id),
              strategyTitle: pausedStrategy.strategyTitle,
              verifiedStatus: pausedStrategy.verifiedStatus,
              isPublic: pausedStrategy.isPublic,
              traderName: pausedStrategy.traderName,
              rejectionReason: pausedStrategy.rejectionReason,
            }
          : null,
      });
    }

    const updatedStatus = action === 'APPROVE' ? 'VERIFIED' : 'REJECTED';
    const isPublic = action === 'APPROVE';

    const strategy = await Strategy.findByIdAndUpdate(
      id,
      {
        verifiedStatus: updatedStatus,
        isPublic,
        ...(action === 'APPROVE'
          ? {
              probationStatus: 'VERIFIED',
              verifiedAt: new Date(),
              rejectionReason: undefined,
            }
          : {
              rejectionReason:
                rejectionReason ||
                'Did not meet live MT5 verification criteria (live account ownership, performance verification, and <= 30% max drawdown).',
            }),
      },
      { new: true }
    );

    if (!strategy) {
      return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });
    }

    if (isFleetExecutionEnabled()) {
      if (action === 'APPROVE') {
        if (strategy.encryptedInvestorPassword && strategy.iv && strategy.tag) {
          try {
            if (!strategy.fleetSyncKey) {
              strategy.fleetSyncKey = generateFleetSyncKey();
            }
            const plainInvestorPw = decryptPassword(
              strategy.encryptedInvestorPassword,
              strategy.iv,
              strategy.tag
            );
            const prov = await provisionMasterContainer({
              strategyId: String(strategy._id),
              mt5Login: strategy.mt5Login,
              mt5Server: strategy.mt5Server,
              mt5InvestorPassword: plainInvestorPw,
              syncKey: strategy.fleetSyncKey,
              traderUserId: strategy.userId ? String(strategy.userId) : undefined,
              startupSymbol: strategy.defaultSymbol || strategy.ownershipChallenge?.symbol,
            });
            if (!prov.skipped) {
              strategy.fleetNodeId = prov.nodeId;
              strategy.fleetContainerId = prov.containerId;
              strategy.fleetStatus = prov.ok ? prov.status || 'RUNNING' : 'ERROR';
            }
            await strategy.save();
          } catch {
            // Keep admin approval successful even if orchestrator is unreachable
          }
        }
      } else {
        await deprovisionMasterContainer(strategy.mt5Login, strategy.mt5Server).catch(() => null);
        strategy.fleetStatus = 'STOPPED';
        await strategy.save().catch(() => null);
      }
    }

    // Send In-App + Email Notification to the Real Trader
    if (strategy.userId) {
      const traderUser = await User.findById(strategy.userId)
        .select('email name')
        .lean()
        .catch(() => null);
      const hasTraderEmail = Boolean(traderUser?.email);

      if (action === 'APPROVE') {
        await dispatchNotification({
          userId: String(strategy.userId),
          email: traderUser?.email,
          title: '✅ Real Trader Account Verified & Published!',
          message: `Congratulations! Your live MT5 strategy "${strategy.strategyTitle}" is verified and now live on the Marketplace accepting subscribers.`,
          traderName: strategy.traderName,
          type: 'VERIFICATION_APPROVED',
          skipEmail: hasTraderEmail,
        });
      } else {
        await dispatchNotification({
          userId: String(strategy.userId),
          email: traderUser?.email,
          title: '❌ Real Trader Verification Declined',
          message: `Your strategy "${strategy.strategyTitle}" could not be verified: ${strategy.rejectionReason}. Your profile remains unlisted.`,
          traderName: strategy.traderName,
          type: 'VERIFICATION_REJECTED',
          skipEmail: hasTraderEmail,
        });
      }

      if (traderUser?.email) {
        await sendStrategyDecisionEmail({
          to: traderUser.email,
          name: traderUser.name || strategy.traderName,
          strategyTitle: strategy.strategyTitle,
          approved: action === 'APPROVE',
          rejectionReason: strategy.rejectionReason,
        }).catch(() => null);
      }
    }

    return NextResponse.json({
      success: true,
      strategy: {
        id: String(strategy._id),
        strategyTitle: strategy.strategyTitle,
        verifiedStatus: strategy.verifiedStatus,
        isPublic: strategy.isPublic,
        traderName: strategy.traderName,
        rejectionReason: strategy.rejectionReason,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handlePATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleAdminAction(req, context);
}

async function handlePOST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return handleAdminAction(req, context);
}

async function handleDELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = requireAdmin(req);
    if (!admin) {
      return NextResponse.json(
        { error: 'Forbidden: Dedicated Admin login required' },
        { status: 403 }
      );
    }
    const { id } = await context.params;
    await connectToDatabase();
    const deleted = await Strategy.findByIdAndDelete(id).select('mt5Login mt5Server').lean();
    if (deleted && isFleetExecutionEnabled()) {
      await deprovisionMasterContainer(deleted.mt5Login, deleted.mt5Server).catch(() => null);
    }
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete strategy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export const PATCH = withAudit(handlePATCH);
export const POST = withAudit(handlePOST);
export const DELETE = withAudit(handleDELETE);
