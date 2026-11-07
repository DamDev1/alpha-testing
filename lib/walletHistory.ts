import WalletTransaction from '@/models/WalletTransaction';
import Subscription from '@/models/Subscription';
import PayoutRequest from '@/models/PayoutRequest';
import Strategy from '@/models/Strategy';
import { WalletTransactionItem } from '@/types';

export async function getUserWalletHistory(
  userId: string,
  userRole: 'COPIER' | 'TRADER'
): Promise<WalletTransactionItem[]> {
  const txDocs = await WalletTransaction.find({ userId })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const items: WalletTransactionItem[] = txDocs.map((t) => ({
    id: String(t._id),
    userId: t.userId,
    userRole: t.userRole,
    type: t.type,
    direction: t.direction,
    amount: t.amount,
    balanceAfter: t.balanceAfter || 0,
    description: t.description,
    reference: t.reference,
    status: t.status,
    createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : new Date().toISOString(),
  }));

  const existingRefs = new Set(items.map((i) => i.reference).filter(Boolean));

  if (userRole === 'COPIER') {
    // Backfill from existing Subscriptions if not already recorded in WalletTransaction
    const subs = await Subscription.find({ copierUserId: userId })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    for (const s of subs) {
      const subPayRef = `SUB-PAY-${String(s._id)}`;
      if (!existingRefs.has(subPayRef)) {
        items.push({
          id: `hist_${subPayRef}`,
          userId,
          userRole: 'COPIER',
          type: 'SUBSCRIPTION_PAYMENT',
          direction: 'DEBIT',
          amount: s.monthlyPrice || 0,
          balanceAfter: 0,
          description: `Subscribed to ${s.traderName} (${s.strategyTitle})`,
          reference: subPayRef,
          status: 'COMPLETED',
          createdAt: s.startDate ? new Date(s.startDate).toISOString() : new Date().toISOString(),
        });
      }

      if (s.status === 'REFUNDED') {
        const subRefRef = `SUB-REFUND-${String(s._id)}`;
        if (!existingRefs.has(subRefRef)) {
          items.push({
            id: `hist_${subRefRef}`,
            userId,
            userRole: 'COPIER',
            type: 'REFUND',
            direction: 'CREDIT',
            amount: s.monthlyPrice || 0,
            balanceAfter: 0,
            description: `100% Subscription Refund from ${s.traderName} (${s.refundReason || 'Refunded to Wallet'})`,
            reference: subRefRef,
            status: 'COMPLETED',
            createdAt: s.refundedAt
              ? new Date(s.refundedAt).toISOString()
              : s.expiryDate
              ? new Date(s.expiryDate).toISOString()
              : new Date().toISOString(),
          });
        }
      }
    }
  } else if (userRole === 'TRADER') {
    const traderStrategies = await Strategy.find({ userId }).select('_id').lean();
    const strategyIds = traderStrategies.map((st) => st._id);

    const subs = await Subscription.find({
      $or: [{ traderUserId: userId }, { strategyId: { $in: strategyIds } }],
    })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    for (const s of subs) {
      const earnRef = `TRADER-EARN-${String(s._id)}`;
      if (!existingRefs.has(earnRef)) {
        items.push({
          id: `hist_${earnRef}`,
          userId,
          userRole: 'TRADER',
          type: 'SUBSCRIBER_EARNING',
          direction: 'CREDIT',
          amount: s.traderPayout || Number(((s.monthlyPrice || 0) * 0.9).toFixed(2)),
          balanceAfter: 0,
          description: `Subscriber payout credit from ${s.strategyTitle} (MT5 #${s.mt5Login})`,
          reference: earnRef,
          status: 'COMPLETED',
          createdAt: s.startDate ? new Date(s.startDate).toISOString() : new Date().toISOString(),
        });
      }

      if (s.status === 'REFUNDED') {
        const deductRef = `TRADER-REFUND-${String(s._id)}`;
        if (!existingRefs.has(deductRef)) {
          items.push({
            id: `hist_${deductRef}`,
            userId,
            userRole: 'TRADER',
            type: 'SUBSCRIBER_REFUND_DEDUCTION',
            direction: 'DEBIT',
            amount: s.traderPayout || Number(((s.monthlyPrice || 0) * 0.9).toFixed(2)),
            balanceAfter: 0,
            description: `Subscriber refund deduction (${s.strategyTitle} refunded to Copy Trader Wallet)`,
            reference: deductRef,
            status: 'COMPLETED',
            createdAt: s.refundedAt
              ? new Date(s.refundedAt).toISOString()
              : new Date().toISOString(),
          });
        }
      }
    }

    const payouts = await PayoutRequest.find({ traderUserId: userId })
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();

    for (const p of payouts) {
      const payoutRef = `PAYOUT-${String(p._id)}`;
      if (!existingRefs.has(payoutRef)) {
        items.push({
          id: `hist_${payoutRef}`,
          userId,
          userRole: 'TRADER',
          type:
            p.status === 'PAID'
              ? 'WITHDRAWAL_PAID'
              : p.status === 'REJECTED'
              ? 'WITHDRAWAL_REJECTED'
              : 'WITHDRAWAL_REQUEST',
          direction: p.status === 'REJECTED' ? 'CREDIT' : 'DEBIT',
          amount: p.amount,
          balanceAfter: 0,
          description:
            p.status === 'PAID'
              ? `Withdrawal paid to ${p.bankName} (${p.accountNumber})`
              : p.status === 'REJECTED'
              ? `Withdrawal rejected & returned to Wallet (${p.adminNote || p.bankName})`
              : `Withdrawal requested to ${p.bankName} (${p.accountNumber})`,
          reference: payoutRef,
          status:
            p.status === 'PAID'
              ? 'COMPLETED'
              : p.status === 'REJECTED'
              ? 'REJECTED'
              : 'PENDING',
          createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString(),
        });
      }
    }
  }

  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

