'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useTrading } from '@/context/TradingContext';
import { Badge, Button, Card } from '@/components/ui';
import {
  User,
  PayoutRequestItem,
  PlatformSettingsConfig,
  Subscription,
} from '@/types';
import {
  ShieldCheck,
  X,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Wallet,
  Users,
  Settings,
  Building,
  ArrowRight,
} from 'lucide-react';

export default function AdminPortalView() {
  const {
    strategies,
    subscriptions: contextSubscriptions,
    settleSubscriptionGuaranteeCycle,
    refreshData,
  } = useTrading();

  const [users, setUsers] = useState<User[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequestItem[]>([]);
  const [allSubscriptions, setAllSubscriptions] = useState<Subscription[]>([]);
  const [settings, setSettings] = useState<PlatformSettingsConfig>({
    platformFeePercent: 10,
    maxCopiersPerTrader: 5,
    maxAllowedDrawdownPercent: 30,
    minTrades90Days: 20,
  });
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchAdminOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.payoutRequests)) setPayoutRequests(data.payoutRequests);
        if (Array.isArray(data.subscriptions)) setAllSubscriptions(data.subscriptions);
        if (data.settings) setSettings(data.settings);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchAdminOverview();
  }, [fetchAdminOverview]);

  const subsList = allSubscriptions.length > 0 ? allSubscriptions : contextSubscriptions;

  const pendingTraders = strategies.filter((s) => s.verifiedStatus === 'PENDING_REVIEW');
  const verifiedTraders = strategies.filter((s) => s.verifiedStatus === 'VERIFIED');
  const copyTraders = users.filter((u) => u.role === 'COPIER');
  const pendingPayouts = payoutRequests.filter((p) => p.status === 'PENDING');
  const lockedEscrows = subsList.filter(
    (s) => s.status === 'ACTIVE' && (!s.escrowStatus || s.escrowStatus === 'LOCKED')
  );
  const activeSubs = subsList.filter((s) => s.status === 'ACTIVE');
  const platformRevenue = activeSubs.reduce((sum, s) => sum + (s.platformFee || 0), 0);

  const handlePayoutDecision = async (
    payoutId: string,
    decision: 'APPROVE_PAYOUT' | 'REJECT_PAYOUT'
  ) => {
    setActionBusyId(payoutId);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: decision, payoutId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to process payout request');
      }
      setFeedback({ type: 'success', text: data.message });
      await fetchAdminOverview();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to process payout',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSettleEscrow = async (subId: string, didWin: boolean) => {
    setActionBusyId(subId);
    setFeedback(null);
    try {
      await settleSubscriptionGuaranteeCycle(
        subId,
        didWin,
        didWin
          ? 'Admin released 30-day escrow payout to Verified Trader'
          : 'Admin refunded 30-day escrow fee to Copy Trader Wallet'
      );
      setFeedback({
        type: 'success',
        text: didWin
          ? 'Escrow payout unlocked and credited to Real Trader Withdraw-Only Wallet.'
          : 'Escrow refunded 100% back to Copy Trader Subscription Wallet.',
      });
      await Promise.all([fetchAdminOverview(), refreshData()]);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to settle escrow',
      });
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-12 max-w-6xl mx-auto">
      {/* Header */}
      <div className="border-b border-alpha-border pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
            Admin Overview
          </h1>
          <p className="text-xs text-alpha-navy/70 mt-1">
            Platform metrics, Real Trader bank payout queue, and 30-day win-guarantee escrows.
          </p>
        </div>

        <Link
          href="/browse-traders"
          className="px-3.5 py-2 rounded-lg border border-alpha-border bg-alpha-white text-xs font-semibold text-alpha-navy hover:bg-alpha-border/30 inline-flex items-center gap-1.5 shrink-0"
        >
          <span>View Marketplace</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Link href="/admin/traders" className="block">
          <Card hoverable padding="md">
            <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
              Pending Traders
            </span>
            <span className="text-2xl font-bold font-mono-nums text-alpha-black mt-1 block">
              {pendingTraders.length}
            </span>
            <span className="text-[10px] text-alpha-navy font-semibold mt-0.5 flex items-center gap-1">
              Review queue <ArrowRight className="w-3 h-3" />
            </span>
          </Card>
        </Link>

        <Link href="/admin/traders" className="block">
          <Card hoverable padding="md">
            <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
              Approved Traders
            </span>
            <span className="text-2xl font-bold font-mono-nums text-alpha-navy mt-1 block">
              {verifiedTraders.length}
            </span>
            <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
              Live on marketplace
            </span>
          </Card>
        </Link>

        <Link href="/admin/copy-traders" className="block">
          <Card hoverable padding="md">
            <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
              Copy Traders
            </span>
            <span className="text-2xl font-bold font-mono-nums text-alpha-black mt-1 block">
              {copyTraders.length}
            </span>
            <span className="text-[10px] text-alpha-navy font-semibold mt-0.5 flex items-center gap-1">
              View portfolios <ArrowRight className="w-3 h-3" />
            </span>
          </Card>
        </Link>

        <Card padding="md">
          <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
            Pending Payouts
          </span>
          <span className="text-2xl font-bold font-mono-nums text-alpha-black mt-1 block">
            {pendingPayouts.length}
          </span>
          <span className="text-[10px] text-alpha-navy/60 mt-0.5 block">
            Bank transfer queue
          </span>
        </Card>

        <Link href="/admin/rules" className="block col-span-2 sm:col-span-1">
          <Card hoverable padding="md">
            <span className="text-[10px] text-alpha-navy/70 font-semibold uppercase block">
              Platform Cut ({settings.platformFeePercent}%)
            </span>
            <span className="text-2xl font-bold font-mono-nums text-alpha-navy mt-1 block">
              +${platformRevenue.toFixed(2)}
            </span>
            <span className="text-[10px] text-alpha-navy font-semibold mt-0.5 flex items-center gap-1">
              Edit rules <ArrowRight className="w-3 h-3" />
            </span>
          </Card>
        </Link>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link href="/admin/traders">
          <Card hoverable padding="md" className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-alpha-navy text-alpha-orange flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-alpha-black">Real Traders</h2>
                <p className="text-xs text-alpha-navy/70">
                  {pendingTraders.length} pending approval &bull; {verifiedTraders.length} approved
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-alpha-navy" />
          </Card>
        </Link>

        <Link href="/admin/copy-traders">
          <Card hoverable padding="md" className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-alpha-navy text-alpha-orange flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-alpha-black">Copy Traders</h2>
                <p className="text-xs text-alpha-navy/70">
                  Inspect portfolios, PnL, trade history &amp; connected traders
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-alpha-navy" />
          </Card>
        </Link>

        <Link href="/admin/rules">
          <Card hoverable padding="md" className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-alpha-navy text-alpha-orange flex items-center justify-center shrink-0">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-alpha-black">Platform Rules</h2>
                <p className="text-xs text-alpha-navy/70">
                  {settings.platformFeePercent}% fee &bull; Max {settings.maxCopiersPerTrader} copiers &bull; {settings.maxAllowedDrawdownPercent}% max DD
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-alpha-navy" />
          </Card>
        </Link>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'success'
              ? 'bg-alpha-navy/5 border-alpha-navy/30 text-alpha-navy'
              : 'bg-alpha-orange/15 border-alpha-orange text-alpha-black'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-alpha-navy/60 hover:text-alpha-black cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Real Trader Payout Withdrawal Queue */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-alpha-border pb-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
              <Building className="w-4 h-4 text-alpha-navy" />
              <span>Real Trader Payout Withdrawal Queue ({payoutRequests.length})</span>
            </h2>
            <p className="text-[11px] text-alpha-navy/70 mt-0.5">
              Approve bank withdrawals from Real Trader Withdraw-Only Wallets or return funds to their wallet.
            </p>
          </div>
        </div>

        {payoutRequests.length === 0 ? (
          <div className="text-center py-8 text-xs text-alpha-navy/70">
            No withdrawal requests submitted by Real Traders yet.
          </div>
        ) : (
          <div className="space-y-3">
            {payoutRequests.map((req) => (
              <div
                key={req.id}
                className="p-4 rounded-xl border border-alpha-border bg-alpha-border/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm font-mono-nums text-alpha-black">
                      ${req.amount.toFixed(2)}
                    </span>
                    <span className="font-semibold text-alpha-navy">
                      {req.traderName} ({req.traderEmail})
                    </span>
                    <Badge
                      variant={
                        req.status === 'PAID'
                          ? 'profit'
                          : req.status === 'REJECTED'
                          ? 'loss'
                          : 'warning'
                      }
                      size="xs"
                    >
                      {req.status}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-alpha-navy/70 font-mono-nums mt-1">
                    Bank: <strong className="text-alpha-black">{req.bankName}</strong> &bull; Account:{' '}
                    <strong className="text-alpha-black">{req.accountNumber}</strong> &bull; Requested:{' '}
                    {new Date(req.createdAt).toLocaleDateString()}
                  </p>
                </div>

                {req.status === 'PENDING' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="xs"
                      isLoading={actionBusyId === req.id}
                      onClick={() => handlePayoutDecision(req.id, 'REJECT_PAYOUT')}
                    >
                      Reject &amp; Return
                    </Button>
                    <Button
                      variant="primary"
                      size="xs"
                      isLoading={actionBusyId === req.id}
                      onClick={() => handlePayoutDecision(req.id, 'APPROVE_PAYOUT')}
                    >
                      Approve &amp; Mark Paid
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Active 30-Day Escrow Subscriptions */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-alpha-border pb-3">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
              <Wallet className="w-4 h-4 text-alpha-navy" />
              <span>30-Day Win-Guarantee Escrow Subscriptions ({lockedEscrows.length} Locked)</span>
            </h2>
            <p className="text-[11px] text-alpha-navy/70 mt-0.5">
              Release escrowed subscriber fees to the Real Trader or refund 100% to the Copy Trader&apos;s wallet.
            </p>
          </div>
        </div>

        {subsList.length === 0 ? (
          <div className="text-center py-8 text-xs text-alpha-navy/70">
            No subscriptions recorded on the platform yet.
          </div>
        ) : (
          <div className="space-y-3">
            {subsList.map((sub) => {
              const isLocked =
                sub.status === 'ACTIVE' && (!sub.escrowStatus || sub.escrowStatus === 'LOCKED');
              return (
                <div
                  key={sub.id}
                  className="p-4 rounded-xl border border-alpha-border bg-alpha-border/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-alpha-black">
                        {sub.copierEmail} &rarr; {sub.traderName} ({sub.strategyTitle})
                      </span>
                      <Badge
                        variant={
                          sub.escrowStatus === 'RELEASED_TO_TRADER'
                            ? 'profit'
                            : sub.escrowStatus === 'REFUNDED_TO_COPIER'
                            ? 'loss'
                            : 'warning'
                        }
                        size="xs"
                      >
                        {sub.escrowStatus || 'LOCKED'}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-alpha-navy/70 font-mono-nums mt-1">
                      Fee: <strong>${sub.monthlyPrice.toFixed(2)}</strong> (Trader Cut: $
                      {(sub.traderPayout || sub.monthlyPrice * 0.9).toFixed(2)} / Platform: $
                      {(sub.platformFee || sub.monthlyPrice * 0.1).toFixed(2)}) &bull; MT5 #{sub.mt5Login} &bull; Expires{' '}
                      {new Date(sub.expiryDate).toLocaleDateString()}
                    </p>
                  </div>

                  {isLocked && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="xs"
                        isLoading={actionBusyId === sub.id}
                        onClick={() => handleSettleEscrow(sub.id, false)}
                      >
                        Force Refund to Copier
                      </Button>
                      <Button
                        variant="primary"
                        size="xs"
                        isLoading={actionBusyId === sub.id}
                        onClick={() => handleSettleEscrow(sub.id, true)}
                      >
                        Release Payout to Trader
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
