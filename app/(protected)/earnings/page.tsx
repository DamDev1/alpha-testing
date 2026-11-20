'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import { Button, Card, Badge, Modal, ModalFooter, Input } from '@/components/ui';
import { selectPrimaryTraderStrategy } from '@/lib/strategyHelpers';
import {
  DollarSign,
  Wallet,
  CheckCircle2,
  Download,
  CreditCard,
  Building,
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
  } = useTrading();

  React.useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const myStrategy = selectPrimaryTraderStrategy(strategies, user);

  const activeSubs = subscriptions.filter((s) => s.status === 'ACTIVE');

  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [withdrawing, setWithdrawing] = useState(false);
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

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="earnings" setCurrentTab={() => {}} />
      </Suspense>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        {/* Top Header */}
        <header className="border-b border-theme-subtle bg-[var(--bg-surface)]/80 backdrop-blur-md px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/dashboard"
              className="text-xs text-theme-muted hover:text-theme-primary transition-colors flex items-center gap-1 font-semibold shrink-0"
            >
              Dashboard
            </Link>
            <span className="text-theme-muted text-xs shrink-0">/</span>
            <span className="text-xs font-bold text-theme-primary truncate">Earnings &amp; Payouts</span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/my-subscribers"
              className="px-2.5 sm:px-3.5 py-1.5 rounded-xl surface-elevated text-xs font-bold text-theme-primary hover:text-profit border border-theme-subtle flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Subscribers ({activeSubs.length})</span>
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6">
          {/* ── HERO BANNER ── */}
          <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 shrink-0 rounded-2xl bg-profit/15 text-profit flex items-center justify-center font-black">
                <Wallet className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight text-theme-primary">
                    Trader Earnings
                  </h1>
                  <Badge variant="profit" size="xs">
                    Available Balance
                  </Badge>
                </div>
                <p className="text-xs text-theme-muted mt-0.5">
                  Earnings from subscribers who copy your strategy when you deliver a winning 30-day cycle.
                </p>
              </div>
            </div>

            <Button
              onClick={handleOpenWithdraw}
              disabled={walletBalance <= 0}
              leftIcon={<Download className="w-3.5 h-3.5" />}
              className="w-full sm:w-auto shrink-0"
            >
              Withdraw Unlocked Payout (${walletBalance.toFixed(2)})
            </Button>
          </Card>

          {feedback && (
            <div
              className={`p-4 rounded-xl border text-xs font-bold flex items-start sm:items-center gap-2.5 ${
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
              <span className="min-w-0 break-words">{feedback.text}</span>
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
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-theme-subtle">
              <h3 className="text-sm font-bold text-theme-primary flex items-center gap-2">
                <Building className="w-4 h-4 text-profit shrink-0" />
                <span>Default Withdrawal Bank Account</span>
              </h3>
              <Link
                href="/settings"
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
                  {(() => {
                    const bank =
                      user?.payoutBank ||
                      (myStrategy?.payoutBank &&
                      !['Pending Bank', 'Default Bank'].includes(myStrategy.payoutBank)
                        ? myStrategy.payoutBank
                        : '');
                    const acct =
                      user?.payoutAccount ||
                      (myStrategy?.payoutAccount && myStrategy.payoutAccount !== '0000000000'
                        ? myStrategy.payoutAccount
                        : '');
                    return bank
                      ? `${bank} • ${acct || 'Linked'}`
                      : 'No payout bank configured yet';
                  })()}
                </p>
                <p className="text-[11px] text-theme-muted">
                  Direct transfer of your earnings to your linked bank account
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
                  <span>Earnings History ({walletHistory.length})</span>
                </h3>
                <p className="text-[11px] text-theme-muted mt-0.5">
                  Your balance increases from subscriber earnings and decreases on bank withdrawals or refunds.
                </p>
              </div>
            </div>

            {walletHistory.length === 0 ? (
              <div className="text-center py-8 text-xs text-theme-muted">
                No wallet transactions recorded yet. You earn payouts automatically when Copy Traders subscribe to your strategy.
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[600px] text-left text-xs font-sans">
                  <thead>
                    <tr className="border-b border-theme-subtle text-theme-muted text-[10px] uppercase tracking-wider">
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Type</th>
                      <th className="py-2.5 px-2.5 font-bold">Description</th>
                      <th className="py-2.5 px-2.5 font-bold whitespace-nowrap">Status</th>
                      <th className="py-2.5 px-2.5 font-bold text-right whitespace-nowrap">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-theme-subtle">
                    {walletHistory.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[var(--bg-elevated)] transition-colors">
                        <td className="py-3 px-2.5 text-theme-muted font-mono-nums whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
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
                        <td className="py-3 px-2.5 font-medium text-theme-primary min-w-[180px]">{tx.description}</td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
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
                        <td className="py-3 px-2.5 text-right font-mono-nums font-bold whitespace-nowrap">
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
                <Download className="w-4 h-4 text-profit shrink-0" />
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
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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
        title="Withdraw Trader Earnings"
        description="Transfer your available subscriber earnings to your linked bank account."
      >
        <form onSubmit={handleConfirmWithdraw} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl surface-elevated border border-theme-subtle flex flex-wrap items-center justify-between gap-2">
            <span className="text-theme-muted">Available for Withdrawal:</span>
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
              className="w-full sm:w-auto"
              onClick={() => setIsWithdrawOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="w-full sm:w-auto"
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
