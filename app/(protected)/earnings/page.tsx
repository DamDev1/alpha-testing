'use client';

import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDownToLine,
  Building2,
  CheckCircle2,
  RefreshCw,
  Wallet,
  X,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import CopierTopNav from '@/components/copier/CopierTopNav';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import { selectPrimaryTraderStrategy } from '@/lib/strategyHelpers';
import { WalletTransactionItem } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function formatMoney(value: number): string {
  return Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTxLabel(tx: WalletTransactionItem): {
  title: string;
  subtitle: string;
  isCredit: boolean;
} {
  const dateStr = formatShortDate(tx.createdAt);
  const isCredit = tx.direction === 'CREDIT';

  if (tx.type === 'SUBSCRIBER_EARNING') {
    return {
      title: tx.description || 'Copier subscription payout',
      subtitle: dateStr ? `${dateStr} · 90% share` : '90% share',
      isCredit: true,
    };
  }
  if (tx.type === 'SUBSCRIBER_REFUND_DEDUCTION') {
    return {
      title: tx.description || 'Refund deduction',
      subtitle: dateStr || 'Refunded',
      isCredit: false,
    };
  }
  if (
    tx.type === 'WITHDRAWAL_REQUEST' ||
    tx.type === 'WITHDRAWAL_PAID' ||
    tx.type === 'WITHDRAWAL_REJECTED'
  ) {
    return {
      title: tx.description || 'Bank withdrawal',
      subtitle: dateStr ? `${dateStr} · ${tx.status.toLowerCase()}` : tx.status.toLowerCase(),
      isCredit,
    };
  }

  return {
    title: tx.description || tx.type.replace(/_/g, ' '),
    subtitle: dateStr,
    isCredit,
  };
}

export default function EarningsPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );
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
    refreshData,
  } = useTrading();

  useEffect(() => {
    if (user && user.role !== 'TRADER') {
      router.replace('/dashboard');
    }
  }, [user, router]);

  const myStrategy = useMemo(
    () => selectPrimaryTraderStrategy(strategies, user),
    [strategies, user]
  );

  const activeSubs = useMemo(
    () => subscriptions.filter((s) => s.status === 'ACTIVE'),
    [subscriptions]
  );

  const safeBalance = Number.isFinite(walletBalance) ? walletBalance : 0;
  const safeWithdrawn = Number.isFinite(totalWithdrawn) ? totalWithdrawn : 0;
  const lifetimeEarned = safeBalance + safeWithdrawn;

  const payoutBank = (
    user?.payoutBank ||
    (myStrategy?.payoutBank &&
    !['Pending Bank', 'Default Bank'].includes(myStrategy.payoutBank)
      ? myStrategy.payoutBank
      : '')
  ).trim();

  const payoutAccount = (
    user?.payoutAccount ||
    (myStrategy?.payoutAccount && myStrategy.payoutAccount !== '0000000000'
      ? myStrategy.payoutAccount
      : '')
  ).trim();

  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [withdrawing, setWithdrawing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isWithdrawOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !withdrawing) setIsWithdrawOpen(false);
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isWithdrawOpen, withdrawing]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshData();
    } finally {
      setTimeout(() => setRefreshing(false), 350);
    }
  };

  const handleOpenWithdraw = () => {
    setWithdrawAmount(safeBalance > 0 ? safeBalance.toFixed(2) : '');
    setFeedback(null);
    setIsWithdrawOpen(true);
  };

  const handleConfirmWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(withdrawAmount);
    if (!numeric || numeric <= 0 || numeric > safeBalance) return;

    setWithdrawing(true);
    setFeedback(null);
    try {
      await withdrawTraderEarnings(numeric);
      setIsWithdrawOpen(false);
      setFeedback({
        type: 'success',
        text: `Withdrawal request for $${numeric.toFixed(2)} sent to your payout bank.`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Withdrawal failed',
      });
    } finally {
      setWithdrawing(false);
    }
  };

  const visibleHistory = showAllHistory
    ? walletHistory
    : walletHistory.slice(0, 6);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#111614] sm:text-4xl">
                Earnings
              </h1>
              <p className="mt-1 text-sm text-[#5F6862]">
                Your 90% share from active copiers, ready to withdraw anytime.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2 pt-1">
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => void handleRefresh()}
                disabled={refreshing}
                aria-label="Refresh earnings"
                className="flex size-10 items-center justify-center rounded-full border border-[#E5DFD1] bg-white text-[#5F6862] shadow-xs transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-4 ${refreshing ? 'animate-spin' : ''}`}
                />
              </motion.button>

              <Link
                href="/my-subscribers"
                className="hidden h-10 items-center rounded-full border border-[#E5DFD1] bg-white px-4 text-xs font-bold text-[#111614] shadow-xs transition-colors hover:border-[#0B5B37]/40 sm:inline-flex"
              >
                Copiers ({activeSubs.length})
              </Link>
            </div>
          </div>

          {/* Feedback Banner */}
          <AnimatePresence initial={false}>
            {feedback && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className={`mt-5 flex items-center gap-2.5 rounded-2xl border px-4 py-3.5 text-xs font-bold ${
                  feedback.type === 'success'
                    ? 'border-[#BFE3CE] bg-[#E5F4EC] text-[#0B5B37]'
                    : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="size-4 shrink-0" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" />
                )}
                <span className="min-w-0 break-words">{feedback.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Responsive 2-Col Split on Desktop, Single Col on Mobile */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-7">
            {/* LEFT COLUMN: Forest-Green Balance Card + Payout Bank + Totals */}
            <div className="space-y-4 lg:col-span-5">
              {/* Available Balance Hero Card */}
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="relative overflow-hidden rounded-3xl bg-[#0B5B37] p-6 text-white shadow-sm"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 size-40 rounded-full bg-white/7"
                />

                <p className="relative text-xs font-semibold text-white/80">
                  Available to withdraw
                </p>
                <p className="relative mt-1 font-display font-mono-nums text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                  ${formatMoney(safeBalance)}
                </p>
                <p className="relative mt-2 text-xs font-medium text-white/80">
                  From <span className="font-mono-nums">{activeSubs.length}</span> active{' '}
                  {activeSubs.length === 1 ? 'copier' : 'copiers'}
                </p>

                <motion.button
                  type="button"
                  whileTap={safeBalance > 0 ? { scale: 0.98 } : undefined}
                  disabled={safeBalance <= 0}
                  onClick={handleOpenWithdraw}
                  className="relative mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#F7C948] text-sm font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                >
                  <ArrowDownToLine className="size-4" />
                  <span>Withdraw money</span>
                </motion.button>
              </motion.section>

              {/* 2 Mini Totals */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                  <span className="text-[11px] font-semibold text-[#6B726D]">
                    Total withdrawn
                  </span>
                  <p className="mt-1 font-display font-mono-nums text-xl font-extrabold text-[#111614]">
                    ${formatMoney(safeWithdrawn)}
                  </p>
                </div>

                <div className="rounded-3xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                  <span className="text-[11px] font-semibold text-[#6B726D]">
                    Lifetime earned
                  </span>
                  <p className="mt-1 font-display font-mono-nums text-xl font-extrabold text-[#0B5B37]">
                    ${formatMoney(lifetimeEarned)}
                  </p>
                </div>
              </div>

              {/* Payout Bank Account Card */}
              <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#111614]">
                    Payout bank
                  </span>
                  <Link
                    href="/settings"
                    className="text-xs font-bold text-[#0B5B37] hover:underline"
                  >
                    {payoutBank ? 'Change' : 'Add bank'}
                  </Link>
                </div>

                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-[#FAF7F0] p-3.5">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
                    <Building2 className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[#111614]">
                      {payoutBank || 'No payout bank added'}
                    </p>
                    <p className="mt-0.5 truncate font-mono-nums text-xs text-[#6B726D]">
                      {payoutBank
                        ? payoutAccount || 'Account linked'
                        : 'Add your bank in settings before withdrawing'}
                    </p>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Withdrawal Requests + Earnings History */}
            <div className="space-y-6 lg:col-span-7">
              {/* Withdrawal Requests */}
              {payoutRequests.length > 0 && (
                <section>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-lg font-extrabold text-[#111614]">
                      Withdrawals
                    </h2>
                    <span className="font-mono-nums text-xs font-semibold text-[#6B726D]">
                      {payoutRequests.length} total
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs">
                    <div className="divide-y divide-[#F1ECE1]">
                      {payoutRequests.map((req) => (
                        <div
                          key={req.id}
                          className="flex items-center justify-between gap-3 px-5 py-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-[#111614]">
                              {req.bankName} ·{' '}
                              <span className="font-mono-nums text-[#5F6862]">
                                {req.accountNumber}
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-[#6B726D]">
                              Requested {formatShortDate(req.createdAt)}
                              {req.adminNote ? ` · ${req.adminNote}` : ''}
                            </p>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className="font-mono-nums text-sm font-extrabold text-[#111614]">
                              ${formatMoney(req.amount)}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                req.status === 'PAID'
                                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                  : req.status === 'REJECTED'
                                    ? 'bg-[#FDF1F1] text-[#C93B2B]'
                                    : 'bg-[#FEF3C7] text-[#92610B]'
                              }`}
                            >
                              {req.status === 'PAID'
                                ? 'Paid'
                                : req.status === 'REJECTED'
                                  ? 'Rejected'
                                  : 'Pending'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              {/* Earnings History */}
              <section>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-[#111614]">History</h2>
                  {walletHistory.length > 6 && (
                    <button
                      type="button"
                      onClick={() => setShowAllHistory((prev) => !prev)}
                      className="text-xs font-bold text-[#0B5B37] hover:underline cursor-pointer"
                    >
                      {showAllHistory
                        ? 'Show less'
                        : `See all (${walletHistory.length})`}
                    </button>
                  )}
                </div>

                <div className="overflow-hidden rounded-3xl border border-[#E7E1D3] bg-white shadow-xs">
                  {visibleHistory.length > 0 ? (
                    <div className="divide-y divide-[#F1ECE1]">
                      {visibleHistory.map((tx) => {
                        const row = formatTxLabel(tx);
                        return (
                          <div
                            key={tx.id}
                            className="flex items-center justify-between gap-3 px-5 py-4"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-extrabold text-[#111614]">
                                {row.title}
                              </p>
                              <p className="mt-0.5 text-xs text-[#6B726D]">
                                {row.subtitle}
                              </p>
                            </div>

                            <span
                              className={`shrink-0 font-mono-nums text-sm font-extrabold ${
                                row.isCredit ? 'text-[#0B5B37]' : 'text-[#111614]'
                              }`}
                            >
                              {row.isCredit
                                ? `+$${formatMoney(tx.amount)}`
                                : `-$${formatMoney(tx.amount)}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="px-5 py-10 text-center">
                      <span className="mx-auto flex size-11 items-center justify-center rounded-full bg-[#FAF7F0] text-[#0B5B37]">
                        <Wallet className="size-5" />
                      </span>
                      <p className="mt-3 text-sm font-extrabold text-[#111614]">
                        No earnings activity yet
                      </p>
                      <p className="mt-1 text-xs text-[#6B726D]">
                        Your 90% share from each subscriber is credited here automatically.
                      </p>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </main>

        {/* Withdraw Modal */}
        {mounted &&
          createPortal(
            <AnimatePresence>
              {isWithdrawOpen && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="withdraw-modal-title"
                  className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
                >
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => !withdrawing && setIsWithdrawOpen(false)}
                    className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
                  />

                  <motion.div
                    initial={{ opacity: 0, y: 20, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 12, scale: 0.96 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="relative z-10 w-full max-w-md overflow-hidden rounded-[28px] border border-[#E7E1D3] bg-[#FAF7F0] text-[#111614] shadow-2xl"
                  >
                    <div className="relative bg-[#0B5B37] px-6 pb-5 pt-6 text-white">
                      <button
                        type="button"
                        onClick={() => !withdrawing && setIsWithdrawOpen(false)}
                        aria-label="Close modal"
                        className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                      >
                        <X className="size-4" />
                      </button>

                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7C948] px-3 py-1 text-[11px] font-extrabold text-[#111614]">
                        <ArrowDownToLine className="size-3.5" />
                        <span>Withdraw</span>
                      </span>

                      <h3
                        id="withdraw-modal-title"
                        className="mt-3 font-display text-2xl font-extrabold text-white"
                      >
                        Withdraw earnings
                      </h3>
                      <p className="mt-1 text-xs text-white/80">
                        Available:{' '}
                        <strong className="font-mono-nums font-extrabold text-white">
                          ${formatMoney(safeBalance)}
                        </strong>
                      </p>
                    </div>

                    <form onSubmit={handleConfirmWithdraw} className="space-y-4 p-6 text-xs">
                      {!payoutBank && (
                        <div className="flex items-start gap-2.5 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] p-3.5 text-xs text-[#6F5C16]">
                          <AlertCircle className="mt-0.5 size-4 shrink-0" />
                          <span>
                            Please{' '}
                            <Link
                              href="/settings"
                              onClick={() => setIsWithdrawOpen(false)}
                              className="font-extrabold text-[#111614] underline"
                            >
                              add your payout bank
                            </Link>{' '}
                            before requesting a withdrawal.
                          </span>
                        </div>
                      )}

                      <div className="space-y-2">
                        <label className="block font-bold text-[#111614]">
                          Amount ($ USD)
                        </label>
                        <div className="relative">
                          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono-nums text-sm font-extrabold text-[#6B726D]">
                            $
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="1"
                            max={safeBalance}
                            required
                            value={withdrawAmount}
                            onChange={(e) => setWithdrawAmount(e.target.value)}
                            className="h-12 w-full rounded-2xl border border-[#DDD7C8] bg-white pl-8 pr-4 font-mono-nums text-base font-extrabold text-[#111614] focus:border-[#0B5B37] focus:outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-3 gap-2 font-mono-nums">
                          {[0.25, 0.5, 1].map((ratio) => (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() =>
                                setWithdrawAmount((safeBalance * ratio).toFixed(2))
                              }
                              className="h-9 rounded-full border border-[#DDD7C8] bg-white text-xs font-bold text-[#111614] hover:border-[#0B5B37]/45 cursor-pointer"
                            >
                              {ratio === 1 ? 'Max' : `${ratio * 100}%`}
                            </button>
                          ))}
                        </div>
                      </div>

                      {payoutBank && (
                        <div className="rounded-2xl border border-[#E7E1D3] bg-white p-3.5">
                          <span className="block text-[11px] font-medium text-[#6B726D]">
                            Sending to
                          </span>
                          <span className="mt-0.5 block font-extrabold text-[#111614]">
                            {payoutBank} ·{' '}
                            <span className="font-mono-nums text-[#5F6862]">
                              {payoutAccount || 'Linked'}
                            </span>
                          </span>
                        </div>
                      )}

                      <div className="space-y-2 pt-1">
                        <motion.button
                          type="submit"
                          whileTap={{ scale: 0.98 }}
                          disabled={
                            withdrawing ||
                            !payoutBank ||
                            Number(withdrawAmount) <= 0 ||
                            Number(withdrawAmount) > safeBalance
                          }
                          className="h-12 w-full rounded-full bg-[#F7C948] text-sm font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
                        >
                          {withdrawing
                            ? 'Submitting request...'
                            : `Withdraw $${formatMoney(Number(withdrawAmount) || 0)}`}
                        </motion.button>

                        <button
                          type="button"
                          disabled={withdrawing}
                          onClick={() => setIsWithdrawOpen(false)}
                          className="h-10 w-full rounded-full text-xs font-bold text-[#6B726D] hover:bg-[#EFEAE0] hover:text-[#111614] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>,
            document.body
          )}

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
      </div>
    </MotionConfig>
  );
}
