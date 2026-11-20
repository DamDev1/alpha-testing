import Strategy from '@/models/Strategy';
import Subscription from '@/models/Subscription';
import User from '@/models/User';
import WalletTransaction from '@/models/WalletTransaction';
import { dispatchNotification } from '@/lib/notifications';
import {
  deprovisionCopierContainerIfIdle,
  deprovisionMasterContainer,
  isFleetExecutionEnabled,
  syncFleetCopierConfig,
} from '@/lib/fleet';

/**
 * Deducts a refunded subscriber's locked trader payout from `escrowBalance` first,
 * falling back to `walletBalance` only if legacy unlocked funds remain.
 */
async function deductTraderEscrowForRefund(
  traderUserId: string,
  traderCut: number
): Promise<{ deducted: number; balanceAfter: number }> {
  const trader = await User.findById(traderUserId);
  if (!trader) {
    return { deducted: 0, balanceAfter: 0 };
  }

  const currentEscrow = Number(trader.escrowBalance || 0);
  const currentWallet = Number(trader.walletBalance || 0);
  const fromEscrow = Math.min(currentEscrow, traderCut);
  const remainingCut = Math.max(0, Number((traderCut - fromEscrow).toFixed(2)));
  const fromWallet = Math.min(currentWallet, remainingCut);

  const nextEscrow = Number(Math.max(0, currentEscrow - fromEscrow).toFixed(2));
  const nextWallet = Number(Math.max(0, currentWallet - fromWallet).toFixed(2));

  trader.escrowBalance = nextEscrow;
  trader.walletBalance = nextWallet;
  await trader.save();

  return {
    deducted: Number((fromEscrow + fromWallet).toFixed(2)),
    balanceAfter: nextEscrow,
  };
}

/**
 * Triggers the Auto-Pause Circuit Breaker on a strategy (e.g. when live drawdown > 30%).
 * - Hides the strategy from Browse Traders (`verifiedStatus = 'PAUSED'`, `isPublic = false`).
 * - Refunds all active subscriptions with `escrowStatus === 'LOCKED'` back to each Copy Trader's Wallet.
 * - Deducts the locked escrow from the Real Trader's `escrowBalance` (Trader gets $0).
 * - Sends In-App and Email notifications to the Real Trader and all refunded Copy Traders.
 */
export async function triggerStrategyCircuitBreaker(
  strategyId: string,
  reason: string = 'Max drawdown exceeded the 30% safety limit'
): Promise<{ paused: boolean; refundedCount: number; totalRefundedUsd: number }> {
  const strategy = await Strategy.findById(strategyId);
  if (!strategy) {
    return { paused: false, refundedCount: 0, totalRefundedUsd: 0 };
  }

  strategy.verifiedStatus = 'PAUSED';
  strategy.isPublic = false;
  strategy.rejectionReason = reason;

  // Find all active subscriptions in their 30-day escrow window
  const activeSubs = await Subscription.find({
    strategyId: strategy._id,
    status: 'ACTIVE',
  });
  const lockedSubs = activeSubs.filter((s) => !s.escrowStatus || s.escrowStatus === 'LOCKED');

  let refundedCount = 0;
  let totalRefundedUsd = 0;

  for (const sub of lockedSubs) {
    const refundAmount = sub.monthlyPrice || 0;
    const traderLockedCut = sub.traderPayout || Number((refundAmount * 0.9).toFixed(2));

    // 1. Update subscription status to REFUNDED
    sub.status = 'REFUNDED';
    sub.escrowStatus = 'REFUNDED_TO_COPIER';
    sub.refundedAt = new Date();
    sub.refundReason = reason;
    await sub.save();

    // 2. Credit 100% of subscription fee back to Copy Trader's Wallet (fund-only credit balance)
    await User.findByIdAndUpdate(sub.copierUserId, {
      $inc: {
        walletBalance: refundAmount,
      },
    });

    // 3. Deduct locked payout from Real Trader's escrowBalance (or legacy walletBalance)
    if (strategy.userId) {
      await deductTraderEscrowForRefund(String(strategy.userId), traderLockedCut);
    }

    // 4. Notify Copy Trader (In-App + Email)
    await dispatchNotification({
      userId: String(sub.copierUserId),
      email: sub.copierEmail,
      title: '🛡️ Subscription Refunded to Your Wallet',
      message: `${strategy.traderName} (${strategy.strategyTitle}) was auto-paused (${reason}). Your $${refundAmount.toFixed(2)} subscription fee has been 100% refunded to your Wallet so you can subscribe to another verified trader.`,
      traderName: strategy.traderName,
      type: 'ESCROW_REFUNDED',
      profit: refundAmount,
    });

    refundedCount += 1;
    totalRefundedUsd += refundAmount;
  }

  strategy.subscribersCount = Math.max(0, (strategy.subscribersCount || 0) - refundedCount);
  if (isFleetExecutionEnabled()) {
    strategy.fleetStatus = 'STOPPED';
  }
  await strategy.save();

  // Notify Fleet Orchestrator & Signal Server so paused master & idle copier containers stop
  if (isFleetExecutionEnabled()) {
    await deprovisionMasterContainer(strategy.mt5Login, strategy.mt5Server).catch(() => null);
    for (const sub of lockedSubs) {
      await syncFleetCopierConfig({
        copierUserId: String(sub.copierUserId),
        mt5Login: sub.mt5Login,
        mt5Server: sub.mt5Server,
      }).catch(() => null);
      await deprovisionCopierContainerIfIdle({
        copierUserId: String(sub.copierUserId),
        mt5Login: sub.mt5Login,
        mt5Server: sub.mt5Server,
        excludeSubscriptionId: String(sub._id),
      }).catch(() => null);
    }
  }

  // Notify Real Trader (In-App + Email)
  if (strategy.userId) {
    await dispatchNotification({
      userId: String(strategy.userId),
      title: '⚠️ Strategy Auto-Paused by Risk Circuit Breaker',
      message: `Your strategy "${strategy.strategyTitle}" was automatically paused and unlisted from Browse Traders (${reason}). ${refundedCount} active subscriber(s) in their 30-day guarantee window were refunded ($${totalRefundedUsd.toFixed(2)}).`,
      traderName: strategy.traderName,
      type: 'CIRCUIT_BREAKER_PAUSED',
    });
  }

  return { paused: true, refundedCount, totalRefundedUsd };
}

/**
 * Evaluates a single subscription's 1-Month (30-Day) Win-Guarantee cycle:
 * - If `didTraderWin === false`: Refunds 100% of `monthlyPrice` to the Copy Trader's Wallet; Trader gets $0.
 * - If `didTraderWin === true`: Releases `traderPayout` from Trader's `escrowBalance` to Trader's withdrawable `walletBalance`.
 */
export async function settleSubscriptionGuarantee(
  subscriptionId: string,
  didTraderWin: boolean,
  reason?: string
): Promise<{
  success: boolean;
  outcome: 'REFUNDED_TO_COPIER' | 'RELEASED_TO_TRADER';
  amount: number;
  message: string;
}> {
  const sub = await Subscription.findOneAndUpdate(
    {
      _id: subscriptionId,
      $or: [{ escrowStatus: 'LOCKED' }, { escrowStatus: { $exists: false } }],
    },
    {
      $set: {
        escrowStatus: didTraderWin ? 'RELEASED_TO_TRADER' : 'REFUNDED_TO_COPIER',
        ...(didTraderWin
          ? {}
          : {
              status: 'REFUNDED',
              refundedAt: new Date(),
              refundReason: reason || 'Trader did not finish the 30-day cycle in net profit',
            }),
      },
    },
    { new: true }
  );
  if (!sub) {
    const existing = await Subscription.findById(subscriptionId).lean();
    if (!existing) {
      throw new Error('Subscription not found');
    }
    throw new Error(`This subscription escrow has already been settled (${existing.escrowStatus}).`);
  }

  const strategy = await Strategy.findById(sub.strategyId);
  const traderUserId = sub.traderUserId || strategy?.userId;
  const fullFee = sub.monthlyPrice || 0;
  const traderCut = sub.traderPayout || Number((fullFee * 0.9).toFixed(2));

  if (!didTraderWin) {
    // TRADER DID NOT WIN IN 30 DAYS -> REFUND COPY TRADER WALLET
    const refundNote = sub.refundReason || 'Trader did not finish the 30-day cycle in net profit';

    // Atomically credit Copy Trader Wallet (fund-only balance to subscribe to another trader)
    const copier = await User.findByIdAndUpdate(
      sub.copierUserId,
      { $inc: { walletBalance: fullFee } },
      { new: true }
    );
    if (copier) {
      await WalletTransaction.create({
        userId: String(sub.copierUserId),
        userRole: 'COPIER',
        type: 'REFUND',
        direction: 'CREDIT',
        amount: fullFee,
        balanceAfter: copier.walletBalance || 0,
        description: `100% Subscription Refund from ${sub.traderName} (${refundNote})`,
        reference: `SUB-REFUND-${String(sub._id)}`,
        status: 'COMPLETED',
      });
    }

    // Deduct from Real Trader's escrowBalance (with legacy walletBalance fallback)
    if (traderUserId) {
      const { deducted, balanceAfter } = await deductTraderEscrowForRefund(
        String(traderUserId),
        traderCut
      );

      await WalletTransaction.create({
        userId: String(traderUserId),
        userRole: 'TRADER',
        type: 'SUBSCRIBER_REFUND_DEDUCTION',
        direction: 'DEBIT',
        amount: deducted,
        balanceAfter,
        description: `Subscriber refund deduction (${sub.strategyTitle} refunded to Copy Trader Wallet)`,
        reference: `TRADER-REFUND-${String(sub._id)}`,
        status: 'COMPLETED',
      });
    }

    if (strategy) {
      const activeCount = await Subscription.countDocuments({
        strategyId: strategy._id,
        status: 'ACTIVE',
      });
      strategy.subscribersCount = activeCount;
      await strategy.save();
    }

    // Notify Copy Trader
    await dispatchNotification({
      userId: String(sub.copierUserId),
      email: sub.copierEmail,
      title: '💰 30-Day Win-Guarantee Refunded to Your Wallet',
      message: `${sub.traderName} did not win during your 30-day cycle (${refundNote}). $${fullFee.toFixed(2)} has been refunded to your Subscription Wallet so you can subscribe to another verified trader!`,
      traderName: sub.traderName,
      type: 'ESCROW_REFUNDED',
      profit: fullFee,
    });

    // Notify Real Trader
    if (traderUserId) {
      await dispatchNotification({
        userId: String(traderUserId),
        title: '❌ 30-Day Subscriber Fee Refunded (No Win)',
        message: `Subscriber #${String(sub.copierUserId).slice(-6)} was refunded $${fullFee.toFixed(2)} from escrow because the 30-day cycle did not close in profit.`,
        traderName: sub.traderName,
        type: 'ESCROW_REFUNDED',
      });
    }

    return {
      success: true,
      outcome: 'REFUNDED_TO_COPIER',
      amount: fullFee,
      message: `$${fullFee.toFixed(2)} has been refunded to the Copy Trader's Wallet under the 30-Day Win-Guarantee.`,
    };
  } else {
    // TRADER WON THE 30-DAY CYCLE -> RELEASE ESCROW LOCK WITHOUT DOUBLE-CREDITING WALLET
    const copier = await User.findById(sub.copierUserId);
    if (copier && (copier.escrowBalance || 0) >= fullFee) {
      await User.findByIdAndUpdate(sub.copierUserId, {
        $inc: { escrowBalance: -fullFee },
      });
    }

    if (traderUserId) {
      const trader = await User.findById(traderUserId);
      if (trader && (trader.escrowBalance || 0) >= traderCut) {
        await User.findByIdAndUpdate(traderUserId, {
          $inc: { escrowBalance: -traderCut, walletBalance: traderCut },
        });
      }

      await dispatchNotification({
        userId: String(traderUserId),
        title: '✅ 30-Day Subscriber Payout Unlocked!',
        message: `You delivered a winning 30-day cycle! $${traderCut.toFixed(2)} is verified unlocked in your Trader Wallet.`,
        traderName: sub.traderName,
        type: 'ESCROW_RELEASED',
        profit: traderCut,
      });
    }

    await dispatchNotification({
      userId: String(sub.copierUserId),
      email: sub.copierEmail,
      title: '🏆 Winning 30-Day Copy Cycle Completed',
      message: `${sub.traderName} delivered a profitable 30-day cycle on "${sub.strategyTitle}". Escrowed subscription fee has been released to the trader.`,
      traderName: sub.traderName,
      type: 'ESCROW_RELEASED',
    });

    return {
      success: true,
      outcome: 'RELEASED_TO_TRADER',
      amount: traderCut,
      message: `$${traderCut.toFixed(2)} unlocked from escrow to the Real Trader's withdrawable wallet.`,
    };
  }
}

