'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { Spinner } from '@/components/ui';
import { PayoutRequestItem } from '@/types';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

type StatusTab = 'PENDING' | 'PAID' | 'REJECTED' | 'ALL';

interface ConfirmTarget {
  payout: PayoutRequestItem;
  mode: 'APPROVE_PAYOUT' | 'REJECT_PAYOUT';
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function AdminPayoutsPage() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  const [payoutRequests, setPayoutRequests] = useState<PayoutRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusTab, setStatusTab] = useState<StatusTab>('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchPayouts = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch('/api/admin/overview', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.payoutRequests)) {
          setPayoutRequests(data.payoutRequests);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchPayouts(false);
    });
  }, [fetchPayouts]);

  useEffect(() => {
    if (!confirmTarget) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setConfirmTarget(null);
      }
    };
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = orig;
      window.removeEventListener('keydown', handleKey);
    };
  }, [confirmTarget, submitting]);

  const metrics = useMemo(() => {
    const pending = payoutRequests.filter((p) => p.status === 'PENDING');
    const paid = payoutRequests.filter((p) => p.status === 'PAID');
    const rejected = payoutRequests.filter((p) => p.status === 'REJECTED');
    return {
      pendingCount: pending.length,
      pendingAmount: pending.reduce((sum, p) => sum + (p.amount || 0), 0),
      paidCount: paid.length,
      paidAmount: paid.reduce((sum, p) => sum + (p.amount || 0), 0),
      rejectedCount: rejected.length,
      totalCount: payoutRequests.length,
    };
  }, [payoutRequests]);

  const filteredPayouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payoutRequests.filter((req) => {
      if (statusTab !== 'ALL' && req.status !== statusTab) return false;
      if (!q) return true;
      const hay = [
        req.traderName,
        req.traderEmail,
        req.bankName,
        req.accountNumber,
        req.adminNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [payoutRequests, statusTab, searchQuery]);

  const handleCopyAccount = async (id: string, accountNumber: string) => {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const openConfirmModal = (
    payout: PayoutRequestItem,
    mode: 'APPROVE_PAYOUT' | 'REJECT_PAYOUT'
  ) => {
    setAdminNote('');
    setConfirmTarget({ payout, mode });
  };

  const handleConfirmDecision = async () => {
    if (!confirmTarget || submitting) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: confirmTarget.mode,
          payoutId: confirmTarget.payout.id,
          adminNote: adminNote.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to process payout request');
      }
      setFeedback({
        type: 'success',
        text: data.message || 'Payout request updated.',
      });
      setConfirmTarget(null);
      setAdminNote('');
      await fetchPayouts(false);
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Failed to process payout request',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const TABS: { id: StatusTab; label: string; count: number }[] = [
    { id: 'PENDING', label: 'Pending', count: metrics.pendingCount },
    { id: 'PAID', label: 'Paid', count: metrics.paidCount },
    { id: 'REJECTED', label: 'Rejected', count: metrics.rejectedCount },
    { id: 'ALL', label: 'All', count: metrics.totalCount },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
            >
              <Link href="/admin" className="hover:text-[#0B5B37]">
                Admin
              </Link>
              <ChevronRight className="size-3.5" />
              <span className="font-bold text-[#111614]">Payout Requests</span>
            </nav>

            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
              Leader Payout Requests
            </h1>
            <p className="mt-1 text-xs text-[#5F6862] sm:text-sm">
              Review bank details, confirm payouts after sending the transfer,
              or reject and return funds to a Leader&apos;s wallet.
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void fetchPayouts(true)}
            className="inline-flex h-10 w-fit items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="rounded-3xl border border-[#F3D56A] bg-[#FEF9E3] p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#6A5A1B]">
                Pending payouts
              </span>
              <Clock className="size-4 text-[#9A6B16]" />
            </div>
            <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
              ${metrics.pendingAmount.toFixed(2)}
            </p>
            <p className="mt-1 font-mono-nums text-xs font-semibold text-[#6A5A1B]">
              {metrics.pendingCount}{' '}
              {metrics.pendingCount === 1 ? 'request' : 'requests'} awaiting
              confirmation
            </p>
          </div>

          <div className="rounded-3xl border border-[#D8E9DF] bg-[#0B5B37] p-5 text-white shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-white/80">
                Total paid out
              </span>
              <Banknote className="size-4 text-[#F7C948]" />
            </div>
            <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-white">
              ${metrics.paidAmount.toFixed(2)}
            </p>
            <p className="mt-1 font-mono-nums text-xs text-white/80">
              {metrics.paidCount}{' '}
              {metrics.paidCount === 1 ? 'transfer' : 'transfers'} confirmed
            </p>
          </div>

          <div className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#6B726D]">
                Rejected &amp; returned
              </span>
              <RotateCcw className="size-4 text-[#6B726D]" />
            </div>
            <p className="mt-1.5 font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
              {metrics.rejectedCount}
            </p>
            <p className="mt-1 text-xs text-[#6B726D]">
              Credited back to Leader wallets
            </p>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              feedback.type === 'success'
                ? 'border-[#D8E9DF] bg-[#E8F4ED] text-[#0B5B37]'
                : 'border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B]'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="size-4 shrink-0" />
              ) : (
                <AlertCircle className="size-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="rounded-full p-1 hover:bg-black/5 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex w-fit max-w-full overflow-x-auto rounded-full bg-[#EDE7D7] p-1">
            {TABS.map((tab) => {
              const active = statusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B5B37] text-white shadow-xs'
                      : 'text-[#4B554F] hover:text-[#111614]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono-nums text-[10px] font-extrabold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white/80 text-[#5F6862]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#6B726D]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search leader, bank, or account..."
              className="h-10 w-full rounded-full border border-[#E5DFD1] bg-white pl-10 pr-9 text-xs text-[#111614] placeholder:text-[#8A928C] shadow-xs focus:border-[#0B5B37] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B726D] hover:text-[#111614] cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Requests List */}
        <section className="space-y-3.5">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white py-16 text-xs text-[#6B726D]">
              <Spinner size="md" />
              <span>Loading payout requests...</span>
            </div>
          ) : filteredPayouts.length === 0 ? (
            <div className="rounded-3xl border border-[#E7E1D3] bg-white px-6 py-16 text-center shadow-xs">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#E5F4EC] text-[#0B5B37]">
                <CheckCircle2 className="size-6" />
              </span>
              <p className="mt-3 font-display text-base font-extrabold text-[#111614]">
                {statusTab === 'PENDING'
                  ? 'All caught up — no pending payout requests'
                  : 'No payout requests match your filters'}
              </p>
              <p className="mt-1 text-xs text-[#6B726D]">
                When a Real Trader requests a bank withdrawal from their
                Earnings page, it appears here for confirmation.
              </p>
            </div>
          ) : (
            filteredPayouts.map((req) => (
              <article
                key={req.id}
                className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  {/* Left: Amount, Leader & Bank Details */}
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                        ${req.amount.toFixed(2)}
                      </span>
                      <span
                        className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold ${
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
                            : 'Pending confirmation'}
                      </span>
                      <span className="text-xs text-[#6B726D]">
                        Requested {formatDateTime(req.createdAt)}
                      </span>
                    </div>

                    <div className="text-xs">
                      <span className="font-extrabold text-[#111614]">
                        {req.traderName}
                      </span>{' '}
                      <span className="text-[#6B726D]">({req.traderEmail})</span>
                    </div>

                    {/* Bank Destination Box */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] px-4 py-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Building2 className="size-4 shrink-0 text-[#0B5B37]" />
                        <div>
                          <span className="block text-[10px] font-semibold text-[#6B726D]">
                            Bank
                          </span>
                          <span className="font-extrabold text-[#111614]">
                            {req.bankName}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <div>
                          <span className="block text-[10px] font-semibold text-[#6B726D]">
                            Account number
                          </span>
                          <span className="font-mono-nums font-extrabold text-[#111614]">
                            {req.accountNumber}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyAccount(req.id, req.accountNumber)
                          }
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-[#DDD7C8] bg-white px-2.5 text-[10.5px] font-bold text-[#0B5B37] transition-colors hover:bg-[#E5F4EC] cursor-pointer"
                        >
                          {copiedId === req.id ? (
                            <>
                              <Check className="size-3" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="size-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {(req.adminNote || req.processedAt) && (
                      <p className="text-[11.5px] text-[#5F6862]">
                        {req.processedAt && (
                          <span className="font-semibold text-[#111614]">
                            Processed {formatDateTime(req.processedAt)}
                          </span>
                        )}
                        {req.adminNote && (
                          <span>
                            {req.processedAt ? ' · ' : ''}
                            Note: {req.adminNote}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Right: Actions */}
                  {req.status === 'PENDING' && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2.5 lg:flex-col lg:items-stretch">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => openConfirmModal(req, 'APPROVE_PAYOUT')}
                        className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] lg:flex-initial cursor-pointer"
                      >
                        <CheckCircle2 className="size-4" />
                        <span>Confirm &amp; mark paid</span>
                      </motion.button>

                      <button
                        type="button"
                        onClick={() => openConfirmModal(req, 'REJECT_PAYOUT')}
                        className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-5 text-xs font-bold text-[#C93B2B] transition-colors hover:bg-[#C93B2B] hover:text-white lg:flex-initial cursor-pointer"
                      >
                        <RotateCcw className="size-3.5" />
                        <span>Reject &amp; return</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>

      {/* Confirmation Modal */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {confirmTarget && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="payout-confirm-title"
                className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => {
                    if (!submitting) setConfirmTarget(null);
                  }}
                  className="fixed inset-0 bg-[#111614]/55 backdrop-blur-xs"
                />

                <motion.div
                  initial={{ opacity: 0, y: 24, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 16, scale: 0.96 }}
                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-10 w-full overflow-hidden rounded-t-[28px] border border-[#E7E1D3] bg-[#FAF7F0] pb-[env(safe-area-inset-bottom)] text-[#111614] shadow-2xl sm:max-w-md sm:rounded-[28px]"
                >
                  {/* Modal Header */}
                  <div
                    className={`relative px-6 py-5 text-white ${
                      confirmTarget.mode === 'APPROVE_PAYOUT'
                        ? 'bg-[#0B5B37]'
                        : 'bg-[#111614]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F7C948]">
                          {confirmTarget.mode === 'APPROVE_PAYOUT'
                            ? 'Confirm Bank Transfer'
                            : 'Reject Withdrawal'}
                        </span>
                        <h2
                          id="payout-confirm-title"
                          className="mt-1.5 font-display text-xl font-extrabold text-white"
                        >
                          {confirmTarget.mode === 'APPROVE_PAYOUT'
                            ? `Confirm $${confirmTarget.payout.amount.toFixed(2)} paid?`
                            : `Return $${confirmTarget.payout.amount.toFixed(2)} to wallet?`}
                        </h2>
                      </div>

                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setConfirmTarget(null)}
                        aria-label="Close modal"
                        className="flex size-8 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  </div>

                  {/* Modal Body */}
                  <div className="space-y-4 p-6 text-xs">
                    <div className="space-y-2 rounded-2xl border border-[#E7E1D3] bg-white p-4">
                      <div className="flex justify-between gap-2 border-b border-[#F1ECE1] pb-2">
                        <span className="text-[#6B726D]">Leader</span>
                        <span className="font-extrabold text-[#111614]">
                          {confirmTarget.payout.traderName}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 border-b border-[#F1ECE1] pb-2">
                        <span className="text-[#6B726D]">Bank</span>
                        <span className="font-bold text-[#111614]">
                          {confirmTarget.payout.bankName}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 border-b border-[#F1ECE1] pb-2">
                        <span className="text-[#6B726D]">Account number</span>
                        <span className="font-mono-nums font-extrabold text-[#111614]">
                          {confirmTarget.payout.accountNumber}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 pt-0.5">
                        <span className="font-bold text-[#111614]">Amount</span>
                        <span className="font-display font-mono-nums text-lg font-extrabold text-[#0B5B37]">
                          ${confirmTarget.payout.amount.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block font-bold text-[#111614]">
                        {confirmTarget.mode === 'APPROVE_PAYOUT'
                          ? 'Transfer reference / note (optional)'
                          : 'Reason for rejection (optional)'}
                      </label>
                      <input
                        type="text"
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        placeholder={
                          confirmTarget.mode === 'APPROVE_PAYOUT'
                            ? 'e.g. NIP transfer ref #8849201'
                            : 'e.g. Bank account details could not be verified'
                        }
                        className="h-11 w-full rounded-2xl border border-[#DDD7C8] bg-white px-4 text-xs text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:outline-none"
                      />
                    </div>

                    <p className="text-[11px] leading-relaxed text-[#5F6862]">
                      {confirmTarget.mode === 'APPROVE_PAYOUT'
                        ? 'This marks the payout as PAID, updates the Leader’s total withdrawn balance, and sends them a confirmation notification.'
                        : 'This marks the request REJECTED, credits the full amount back to the Leader’s available wallet balance, and notifies them.'}
                    </p>

                    <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setConfirmTarget(null)}
                        className="h-11 w-full rounded-full border border-[#DDD7C8] bg-white px-5 text-xs font-extrabold text-[#111614] hover:bg-[#F4EFE4] sm:flex-1 cursor-pointer"
                      >
                        Cancel
                      </button>

                      <motion.button
                        type="button"
                        whileTap={!submitting ? { scale: 0.98 } : undefined}
                        disabled={submitting}
                        onClick={() => void handleConfirmDecision()}
                        className={`h-11 w-full rounded-full px-5 text-xs font-extrabold text-white shadow-xs transition-colors disabled:opacity-50 sm:flex-1 cursor-pointer ${
                          confirmTarget.mode === 'APPROVE_PAYOUT'
                            ? 'bg-[#0B5B37] hover:bg-[#09472B]'
                            : 'bg-[#C93B2B] hover:bg-[#A82D20]'
                        }`}
                      >
                        {submitting
                          ? 'Processing...'
                          : confirmTarget.mode === 'APPROVE_PAYOUT'
                            ? 'Yes, mark as paid'
                            : 'Yes, reject & return'}
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </AdminShell>
  );
}
