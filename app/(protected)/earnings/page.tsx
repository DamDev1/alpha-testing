'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Card, Badge, Modal, ModalFooter, Input } from '@/components/ui';
import {
  DollarSign,
  Wallet,
  CheckCircle2,
  Clock,
  Download,
  CreditCard,
  Building,
  Lock,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';

export default function EarningsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    subscriptions,
    strategies,
    walletBalance,
    totalWithdrawn,
    payoutRequests,
    walletHistory,
    withdrawTraderEarnings,
    settleSubscriptionGuaranteeCycle,
  } = useTrading();

  React.useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const myStrategy = strategies.find(
    (s) => s.userId === user?.id || s.traderName.toLowerCase() === (user?.name || '').toLowerCase()
  );

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');
  const lockedEscrowSubs = activeSubs.filter((s) => !s.escrowStatus || s.escrowStatus === 'LOCKED');

  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [withdrawing, setWithdrawing] = useState(false);
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleOpenWithdraw = () => {
    setWithdrawAmount(walletBalance > 0 ? walletBalance.toFixed(2) : '');
    setFeedback(null);
    setIsWithdrawOpen(true);
  };

  const handleConfirmWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawing(true);
    setFeedback(null);
    try {
      await withdrawTraderEarnings(Number(withdrawAmount));
      setIsWithdrawOpen(false);
      setFeedback({
        type: 'success',
        text: `Withdrawal of $${Number(withdrawAmount).toFixed(2)} dispatched to your payout bank account!`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Withdrawal failed';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setWithdrawing(false);
    }
  };

  const handleSettleCycle = async (subId: string, didWin: boolean) => {
    setSettlingId(subId);
    setFeedback(null);
    try {
      await settleSubscriptionGuaranteeCycle(
        subId,
        didWin,
        didWin
          ? 'Trader delivered a winning 30-day cycle'
          : 'Trader did not win during the 1-month guarantee cycle — refunded to Copy Trader Wallet'
      );
      setFeedback({
        type: 'success',
        text: didWin
          ? '30-Day cycle won! Subscriber fee unlocked from Escrow into your Withdrawable Wallet.'
          : '30-Day cycle settled as non-winning: Subscriber fee refunded back to the Copy Trader Wallet.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to settle 30-day cycle';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSettlingId(null);
    }
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="earnings" setCurrentTab={() => {}} />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 flex items-center justify-between sticky top-14 lg:top-0 z-20">
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs">/</span>
            <span className="text-xs font-bold text-theme-primary">Trader Withdraw-Only Wallet &amp; Escrow</span>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/my-subscribers"
              className="px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors"
            >
              <span>Subscribers ({activeSubs.length})</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-profit/15 text-profit flex items-center justify-center font-black">
                <Wallet className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl font-black tracking-tight text-theme-primary">
                    Real Trader Wallet
                  </h1>
                  <Badge variant="profit" size="xs" icon={<Lock className="w-3 h-3" />}>
                    Withdraw-Only &bull; No Funding
                  </Badge>
                </div>
                <p className="text-xs text-theme-muted mt-0.5">
                  You earn strictly when you have subscribers connected to you and deliver a winning 30-day cycle.
                </p>
              </div>
            </div>

            <Button
              onClick={handleOpenWithdraw}
              disabled={walletBalance <= 0}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              className="shrink-0"
            >
              Withdraw Unlocked Payout (${walletBalance.toFixed(2)})
            </Button>
          </Card>

          {feedback && (
            <div
              className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
                feedback.type === 'success'
                  ? 'bg-profit/10 border-profit/30 text-profit'
                  : 'bg-loss/10 border-loss/30 text-loss'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* ── WALLET METRICS TILES ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase font-extrabold text-theme-muted">
                  Available to Withdraw
                </span>
                <CheckCircle2 className="w-4 h-4 text-profit" />
              </div>
              <span className="text-2xl sm:text-3xl font-black font-mono-nums text-profit block mt-1">
                ${walletBalance.toFixed(2)}
              </span>
              <p className="text-[11px] text-theme-muted mt-2">
                Earned from connected subscribers ({activeSubs.length} active)
              </p>
            </Card>

            <Card padding="md">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase font-extrabold text-theme-muted">
                  Total Withdrawn
                </span>
                <DollarSign className="w-4 h-4 text-cyan" />
              </div>
              <span className="text-2xl sm:text-3xl font-black font-mono-nums text-cyan block mt-1">
                ${totalWithdrawn.toFixed(2)}
              </span>
              <p className="text-[11px] text-theme-muted mt-2">
                Subscriber payout share transferred to bank
              </p>
            </Card>
          </div>

          {/* ── PAYOUT METHOD CARD ── */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Building className="w-4 h-4 text-profit" />
                <span>Default Withdrawal Bank Account</span>
              </h3>
              <Link
                href="/my-strategy"
                className="text-xs font-bold text-profit hover:underline"
              >
                Update Bank Details
              </Link>
            </div>

            <div className="flex items-center gap-3 surface-elevated p-3.5 rounded-xl border border-theme-subtle">
              <div className="w-9 h-9 rounded-xl bg-profit/15 text-profit flex items-center justify-center font-bold">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-theme-primary">
                  {myStrategy?.payoutBank
                    ? `${myStrategy.payoutBank} • ${myStrategy.payoutAccount || 'Linked'}`
                    : 'No payout bank configured yet'}
                </p>
                <p className="text-[11px] text-theme-muted">
                  Real Trader Withdraw-Only Wallet &mdash; Direct transfer of unlocked subscriber earnings
                </p>
              </div>
            </div>
          </Card>

          {/* ── REAL TRADER WALLET TRANSACTION HISTORY ── */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div>
                <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-profit" />
                  <span>Real Trader Wallet History ({walletHistory.length})</span>
                </h3>
                <p className="text-[11px] text-theme-muted mt-0.5">
                  Real Traders cannot fund their wallet. Your balance only increases from subscriber payouts and decreases on bank withdrawals or subscriber refunds.
                </p>
              </div>
              <Badge variant="profit" size="xs">
                Withdraw-Only Wallet
              </Badge>
            </div>

            {walletHistory.length === 0 ? (
              <div className="text-center py-8 text-xs text-theme-muted">
                No wallet transactions recorded yet. You earn payouts automatically when Copy Traders subscribe to your strategy.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 font-bold">Date</th>
                      <th className="py-2.5 font-bold">Type</th>
                      <th className="py-2.5 font-bold">Description</th>
                      <th className="py-2.5 font-bold">Status</th>
                      <th className="py-2.5 font-bold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle">
                    {walletHistory.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 text-theme-muted font-mono-nums">
                          {new Date(tx.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3">
                          <Badge
                            variant={
                              tx.type === 'SUBSCRIBER_EARNING'
                                ? 'profit'
                                : tx.type === 'SUBSCRIBER_REFUND_DEDUCTION'
                                ? 'warning'
                                : 'cyan'
                            }
                            size="xs"
                          >
                            {tx.type === 'SUBSCRIBER_EARNING'
                              ? 'SUBSCRIBER PAYOUT'
                              : tx.type === 'SUBSCRIBER_REFUND_DEDUCTION'
                              ? 'REFUND DEDUCTION'
                              : 'BANK WITHDRAWAL'}
                          </Badge>
                        </td>
                        <td className="py-3 font-medium text-theme-primary">{tx.description}</td>
                        <td className="py-3">
                          <Badge
                            variant={
                              tx.status === 'COMPLETED'
                                ? 'profit'
                                : tx.status === 'REJECTED'
                                ? 'loss'
                                : 'warning'
                            }
                            size="xs"
                          >
                            {tx.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right font-mono-nums font-bold">
                          <span className={tx.direction === 'CREDIT' ? 'text-profit' : 'text-theme-primary'}>
                            {tx.direction === 'CREDIT' ? '+' : '-'}${tx.amount.toFixed(2)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* ── PAYOUT REQUEST HISTORY ── */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Download className="w-4 h-4 text-profit" />
                <span>Payout Withdrawal Requests ({payoutRequests.length})</span>
              </h3>
            </div>

            {payoutRequests.length === 0 ? (
              <div className="text-center py-6 text-xs text-theme-muted">
                No withdrawal requests submitted yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {payoutRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-xl surface-elevated border border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold font-mono-nums text-theme-primary">
                          ${req.amount.toFixed(2)}
                        </span>
                        <span className="text-theme-muted">
                          &rarr; {req.bankName} ({req.accountNumber})
                        </span>
                      </div>
                      <p className="text-[11px] text-theme-muted mt-0.5">
                        Requested {new Date(req.createdAt).toLocaleDateString()}
                        {req.adminNote ? ` • ${req.adminNote}` : ''}
                      </p>
                    </div>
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
                ))}
              </div>
            )}
          </Card>
        </div>
      </main>

      {/* ── WITHDRAW MODAL ── */}
      <Modal
        isOpen={isWithdrawOpen}
        onClose={() => setIsWithdrawOpen(false)}
        title="Withdraw Unlocked Trader Earnings"
        description="Real Trader wallets are withdraw-only. Transfer your unlocked subscriber payouts to your linked bank."
      >
        <form onSubmit={handleConfirmWithdraw} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl surface-elevated border border-theme-subtle flex items-center justify-between">
            <span className="text-theme-muted">Unlocked Withdrawable Balance:</span>
            <span className="text-base font-black font-mono-nums text-profit">
              ${walletBalance.toFixed(2)}
            </span>
          </div>

          <Input
            label="Withdrawal Amount ($ USD)"
            type="number"
            step="0.01"
            min="1"
            max={walletBalance}
            required
            value={withdrawAmount}
            onChange={(e) => setWithdrawAmount(e.target.value)}
          />

          <ModalFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsWithdrawOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={withdrawing}
              disabled={Number(withdrawAmount) <= 0 || Number(withdrawAmount) > walletBalance}
            >
              Confirm Withdrawal
            </Button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
