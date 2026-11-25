import mongoose from 'mongoose';
import Strategy, { IStrategy } from '@/models/Strategy';
import User from '@/models/User';
import { dispatchNotification } from '@/lib/notifications';
import { sendStrategyDecisionEmail } from '@/lib/email';
import { PlatformSettingsConfig, ProbationStatus, TraderStrategy } from '@/types';

/**
 * Resolves a trader's target strategy by ID, or returns their active
 * VERIFIED / PENDING_REVIEW strategy (falling back to latest submission).
 */
export async function findActiveTraderStrategy(
  userId: string,
  strategyId?: string
): Promise<IStrategy | null> {
  if (strategyId && mongoose.Types.ObjectId.isValid(strategyId)) {
    return Strategy.findOne({ _id: strategyId, userId });
  }

  const active = await Strategy.findOne({
    userId,
    verifiedStatus: { $in: ['VERIFIED', 'PENDING_REVIEW'] },
  }).sort({ createdAt: -1 });

  if (active) return active;
  return Strategy.findOne({ userId }).sort({ createdAt: -1 });
}

const PROMOTION_THROTTLE_MS = 60_000;
let lastPromotionSweepAt = 0;
let inFlightPromotionSweep: Promise<number> | null = null;

/**
 * Promotes strategies that passed live probation and exceeded the Admin review deadline.
 * Intended for background/cron sweeps; API read paths should call `promoteOverdueVerifiedStrategies`.
 */
export async function forcePromoteOverdueVerifiedStrategies(): Promise<number> {
  const now = new Date();
  const overdue = await Strategy.find({
    verifiedStatus: 'PENDING_REVIEW',
    probationStatus: 'PASSED_WAITING_ADMIN',
    autoApproveAt: { $lte: now },
  }).lean();

  if (!overdue.length) return 0;

  let promotedCount = 0;
  for (const s of overdue) {
    const updated = await Strategy.findOneAndUpdate(
      { _id: s._id, verifiedStatus: 'PENDING_REVIEW', probationStatus: 'PASSED_WAITING_ADMIN' },
      {
        $set: {
          verifiedStatus: 'VERIFIED',
          isPublic: true,
          probationStatus: 'VERIFIED',
          verifiedAt: now,
        },
      },
      { new: true }
    );
    if (!updated) continue;

    promotedCount += 1;
    if (updated.userId) {
      const traderUser = await User.findById(updated.userId)
        .select('email name')
        .lean()
        .catch(() => null);
      const hasTraderEmail = Boolean(traderUser?.email);

      await dispatchNotification({
        userId: String(updated.userId),
        email: traderUser?.email,
        title: '✅ Strategy Verified & Published!',
        message: `Your strategy "${updated.strategyTitle}" passed live verification and is now published on the Marketplace.`,
        traderName: updated.traderName,
        type: 'VERIFICATION_APPROVED',
        skipEmail: hasTraderEmail,
      });

      if (traderUser?.email) {
        await sendStrategyDecisionEmail({
          to: traderUser.email,
          name: traderUser.name || updated.traderName,
          strategyTitle: updated.strategyTitle,
          approved: true,
        }).catch(() => null);
      }
    }
  }
  return promotedCount;
}

/**
 * Throttled wrapper around `forcePromoteOverdueVerifiedStrategies` for API read paths.
 * Runs at most once per 60 seconds and deduplicates concurrent callers.
 */
export async function promoteOverdueVerifiedStrategies(): Promise<number> {
  const now = Date.now();
  if (now - lastPromotionSweepAt < PROMOTION_THROTTLE_MS) {
    return 0;
  }
  if (inFlightPromotionSweep) {
    return inFlightPromotionSweep;
  }

  inFlightPromotionSweep = forcePromoteOverdueVerifiedStrategies()
    .then((count) => {
      lastPromotionSweepAt = Date.now();
      return count;
    })
    .finally(() => {
      inFlightPromotionSweep = null;
    });

  return inFlightPromotionSweep;
}

/**
 * Evaluates live probation thresholds after syncing closed deals since ownership verification.
 */
export async function applyProbationProgress(
  strategy: IStrategy,
  stats: {
    closedTradesCount: number;
    netProfit: number;
    gainPercent: number;
    winRatePercent: number;
    drawdownPercent: number;
    balance: number;
    equity: number;
    lastTrade?: IStrategy['lastTrade'];
    recentTrades?: IStrategy['recentTrades'];
  },
  settings: PlatformSettingsConfig
): Promise<{ transitionedToWaitingAdmin: boolean }> {
  strategy.balance = stats.balance;
  strategy.equity = stats.equity;
  strategy.totalTrades = stats.closedTradesCount;
  strategy.probationTradesCount = stats.closedTradesCount;
  strategy.probationNetProfit = stats.netProfit;
  strategy.probationGainPercent = stats.gainPercent;
  strategy.gainPercent = stats.gainPercent;
  strategy.winRatePercent = stats.winRatePercent;
  strategy.drawdownPercent = stats.drawdownPercent;
  if (stats.lastTrade) strategy.lastTrade = stats.lastTrade;
  if (Array.isArray(stats.recentTrades)) strategy.recentTrades = stats.recentTrades;

  let transitioned = false;
  if (
    strategy.verifiedStatus === 'PENDING_REVIEW' &&
    strategy.ownershipVerified &&
    strategy.probationStatus === 'MONITORING' &&
    stats.closedTradesCount >= settings.minProbationTrades &&
    stats.gainPercent > settings.minProbationGainPercent
  ) {
    const now = new Date();
    const autoApproveAt = new Date(
      now.getTime() + settings.autoApproveAfterHours * 60 * 60 * 1000
    );
    strategy.probationStatus = 'PASSED_WAITING_ADMIN';
    strategy.probationPassedAt = now;
    strategy.autoApproveAt = autoApproveAt;
    transitioned = true;

    if (strategy.userId) {
      await dispatchNotification({
        userId: String(strategy.userId),
        title: '🎯 Live Verification Milestone Reached!',
        message: `"${strategy.strategyTitle}" reached +${stats.gainPercent.toFixed(1)}% across ${stats.closedTradesCount} live trades and is now in final verification review.`,
        traderName: strategy.traderName,
        type: 'TRADE_CLOSE',
      });
    }
  }

  return { transitionedToWaitingAdmin: transitioned };
}

type LeanStrategyLike = {
  _id: unknown;
  userId?: unknown;
  traderName?: string;
  strategyTitle?: string;
  description?: string;
  mt5Server?: string;
  mt5Login?: string;
  monthlyPrice?: number;
  payoutBank?: string;
  payoutAccount?: string;
  verifiedStatus?: string;
  rejectionReason?: string;
  isPublic?: boolean;
  isFeatured?: boolean;
  ownershipVerified?: boolean;
  ownershipVerifiedAt?: Date | string;
  ownershipChallenge?: TraderStrategy['ownershipChallenge'];
  probationStatus?: ProbationStatus;
  probationStartedAt?: Date | string;
  probationBaselineBalance?: number;
  probationTradesCount?: number;
  probationNetProfit?: number;
  probationGainPercent?: number;
  probationPassedAt?: Date | string;
  autoApproveAt?: Date | string;
  verifiedAt?: Date | string;
  createdAt?: Date | string;
  initialBalance?: number;
  balance?: number;
  equity?: number;
  gainPercent?: number;
  drawdownPercent?: number;
  winRatePercent?: number;
  totalTrades?: number;
  subscribersCount?: number;
  auditScorecard?: TraderStrategy['auditScorecard'];
  lastTrade?: IStrategy['lastTrade'] | null;
  recentTrades?: IStrategy['recentTrades'];
  reviews?: IStrategy['reviews'];
};

function toIso(val: Date | string | undefined): string | undefined {
  if (!val) return undefined;
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

/**
 * Formats a Strategy document consistently for Marketplace, Trader, and Admin endpoints.
 */
export function formatStrategyDto(s: LeanStrategyLike, canViewPrivate: boolean) {
  const verifiedStatus = (s.verifiedStatus || 'PENDING_REVIEW') as TraderStrategy['verifiedStatus'];
  const inferredProbation: ProbationStatus =
    s.probationStatus ||
    (verifiedStatus === 'VERIFIED'
      ? 'VERIFIED'
      : s.ownershipVerified
      ? 'MONITORING'
      : 'OWNERSHIP_PENDING');

  return {
    id: String(s._id),
    userId: String(s.userId || ''),
    traderName: s.traderName || 'Master Trader',
    strategyTitle: s.strategyTitle || '',
    description: s.description || '',
    mt5Server: s.mt5Server || '',
    ...(canViewPrivate
      ? {
          mt5Login: s.mt5Login || '',
          payoutBank: s.payoutBank || '',
          payoutAccount: s.payoutAccount || '',
          ownershipChallenge: s.ownershipChallenge || undefined,
        }
      : {}),
    monthlyPrice: s.monthlyPrice ?? 0,
    verifiedStatus,
    rejectionReason: s.rejectionReason,
    isPublic: s.isPublic ?? verifiedStatus === 'VERIFIED',
    isFeatured: Boolean(s.isFeatured),
    ownershipVerified: Boolean(s.ownershipVerified),
    ownershipVerifiedAt: toIso(s.ownershipVerifiedAt),
    probationStatus: inferredProbation,
    probationStartedAt: toIso(s.probationStartedAt),
    probationBaselineBalance: s.probationBaselineBalance ?? s.initialBalance ?? s.balance ?? 0,
    probationTradesCount: s.probationTradesCount ?? s.totalTrades ?? 0,
    probationNetProfit: s.probationNetProfit ?? 0,
    probationGainPercent: s.probationGainPercent ?? s.gainPercent ?? 0,
    probationPassedAt: toIso(s.probationPassedAt),
    autoApproveAt: toIso(s.autoApproveAt),
    verifiedAt: toIso(s.verifiedAt),
    createdAt: toIso(s.createdAt) || new Date().toISOString(),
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
    recentTrades: s.recentTrades || [],
    ...(s.reviews ? { reviews: s.reviews } : {}),
  };
}
