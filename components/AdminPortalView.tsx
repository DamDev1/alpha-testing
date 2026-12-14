'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Building,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import {
  PayoutRequestItem,
  PlatformSettingsConfig,
  Subscription,
  TraderStrategy,
  User,
} from '@/types';

export default function AdminPortalView() {
  const { strategies, subscriptions: contextSubscriptions } = useTrading();

  const [users, setUsers] = useState<User[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequestItem[]>([]);
  const [allSubscriptions, setAllSubscriptions] = useState<Subscription[]>([]);
  const [adminStrategies, setAdminStrategies] = useState<TraderStrategy[]>([]);
  const [settings, setSettings] = useState<PlatformSettingsConfig>({
    platformFeePercent: 10,
    maxCopiersPerTrader: 5,
    maxAllowedDrawdownPercent: 30,
    minProbationTrades: 3,
    minProbationGainPercent: 10,
    autoApproveAfterHours: 24,
    syncAgentMonthlyPrice: 10,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const fetchAdminOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.users)) setUsers(data.users);
        if (Array.isArray(data.payoutRequests))
          setPayoutRequests(data.payoutRequests);
        if (Array.isArray(data.subscriptions))
          setAllSubscriptions(data.subscriptions);
        if (Array.isArray(data.strategies))
          setAdminStrategies(data.strategies);
        if (data.settings) setSettings(data.settings);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchAdminOverview();
    });
  }, [fetchAdminOverview]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchAdminOverview();
    } finally {
      setRefreshing(false);
    }
  };

  const subsList =
    allSubscriptions.length > 0 ? allSubscriptions : contextSubscriptions;
  const strategyList =
    adminStrategies.length > 0 ? adminStrategies : strategies;

  const pendingTraders = strategyList.filter(
    (s) => s.verifiedStatus === 'PENDING_REVIEW'
  );
  const verifiedTraders = strategyList.filter(
    (s) => s.verifiedStatus === 'VERIFIED'
  );
  const copyTraders = users.filter((u) => u.role === 'COPIER');
  const pendingPayouts = payoutRequests.filter((p) => p.status === 'PENDING');
  const activeSubs = subsList.filter((s) => s.status === 'ACTIVE');
  const platformRevenue = activeSubs.reduce(
    (sum, s) => sum + (s.platformFee || 0),
    0
  );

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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#111614] sm:text-3xl">
            Admin Overview
          </h1>
          <p className="mt-1 text-xs text-[#5F6862] sm:text-sm">
            Platform metrics, Leader verification queues, and payout approvals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <Link
            href="/admin/audit"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
          >
            <Activity className="size-3.5 text-[#0B5B37]" />
            <span>Audit &amp; Health</span>
          </Link>

          <Link
            href="/admin/marketplace"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B5B37] px-4 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#09472B]"
          >
            <span>Admin Marketplace</span>
            <ExternalLink className="size-3.5" />
          </Link>
        </div>
      </div>

      {/* Forest-Green Revenue Hero Banner */}
      <section className="relative overflow-hidden rounded-[28px] bg-[#0B5B37] p-6 text-white shadow-xs sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 size-44 rounded-full bg-white/8"
        />
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-[#F7C948]">
              Platform Cut ({settings.platformFeePercent}%)
            </span>
            <p className="mt-3 font-display font-mono-nums text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              +${platformRevenue.toFixed(2)}
            </p>
            <p className="mt-1.5 text-xs text-white/80">
              Active subscription fee cut across{' '}
              <strong className="font-mono-nums text-white">
                {activeSubs.length}
              </strong>{' '}
              active copying {activeSubs.length === 1 ? 'cycle' : 'cycles'} ·
              Sync Agent fee{' '}
              <strong className="font-mono-nums text-white">
                ${(settings.syncAgentMonthlyPrice ?? 10).toFixed(2)}/mo
              </strong>
            </p>
          </div>

          <Link
            href="/admin/rules"
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F7C948] px-5 text-xs font-extrabold text-[#111614] shadow-xs transition-colors hover:bg-[#EFC03B] sm:self-end"
          >
            <Settings className="size-3.5" />
            <span>Edit platform rules</span>
          </Link>
        </div>
      </section>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Link
          href="/admin/traders"
          className="group rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
        >
          <span className="text-[11px] font-semibold text-[#6B726D]">
            Pending Leaders
          </span>
          <span className="mt-1.5 block font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
            {pendingTraders.length}
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B5B37] group-hover:translate-x-0.5 transition-transform">
            <span>Review queue</span>
            <ArrowRight className="size-3" />
          </span>
        </Link>

        <Link
          href="/admin/traders"
          className="group rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
        >
          <span className="text-[11px] font-semibold text-[#6B726D]">
            Approved Leaders
          </span>
          <span className="mt-1.5 block font-display font-mono-nums text-3xl font-extrabold text-[#0B5B37]">
            {verifiedTraders.length}
          </span>
          <span className="mt-2 block text-[11px] text-[#6B726D]">
            Live on marketplace
          </span>
        </Link>

        <Link
          href="/admin/copy-traders"
          className="group rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
        >
          <span className="text-[11px] font-semibold text-[#6B726D]">
            Copy Traders
          </span>
          <span className="mt-1.5 block font-display font-mono-nums text-3xl font-extrabold text-[#111614]">
            {copyTraders.length}
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B5B37] group-hover:translate-x-0.5 transition-transform">
            <span>View portfolios</span>
            <ArrowRight className="size-3" />
          </span>
        </Link>

        <Link
          href="/admin/payouts"
          className="group rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
        >
          <span className="text-[11px] font-semibold text-[#6B726D]">
            Pending Payouts
          </span>
          <span
            className={`mt-1.5 block font-display font-mono-nums text-3xl font-extrabold ${
              pendingPayouts.length > 0 ? 'text-[#9A6B16]' : 'text-[#111614]'
            }`}
          >
            {pendingPayouts.length}
          </span>
          <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#0B5B37] transition-transform group-hover:translate-x-0.5">
            <span>Confirm payouts</span>
            <ArrowRight className="size-3" />
          </span>
        </Link>
      </div>

      {/* Quick Directory Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <Link
          href="/admin/traders"
          className="group flex items-center justify-between gap-3 rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#E5F4EC] text-[#0B5B37]">
              <ShieldCheck className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-extrabold text-[#111614]">
                Leaders
              </h2>
              <p className="mt-0.5 truncate text-xs text-[#6B726D]">
                {pendingTraders.length} pending · {verifiedTraders.length}{' '}
                approved
              </p>
            </div>
          </div>
          <ArrowRight className="size-4 shrink-0 text-[#0B5B37] transition-transform group-hover:translate-x-0.5" />
        </Link>

        <Link
          href="/admin/copy-traders"
          className="group flex items-center justify-between gap-3 rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#92610B]">
              <Users className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-extrabold text-[#111614]">
                Copy Traders
              </h2>
              <p className="mt-0.5 truncate text-xs text-[#6B726D]">
                Portfolios, PnL, history &amp; linked leaders
              </p>
            </div>
          </div>
          <ArrowRight className="size-4 shrink-0 text-[#0B5B37] transition-transform group-hover:translate-x-0.5" />
        </Link>

        <Link
          href="/admin/rules"
          className="group flex items-center justify-between gap-3 rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs transition-all hover:border-[#0B5B37]/40"
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#FAF7F0] text-[#111614] border border-[#E7E1D3]">
              <Settings className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-extrabold text-[#111614]">
                Platform Rules
              </h2>
              <p className="mt-0.5 truncate font-mono-nums text-xs text-[#6B726D]">
                {settings.platformFeePercent}% cut · Max{' '}
                {settings.maxCopiersPerTrader} copiers ·{' '}
                {settings.maxAllowedDrawdownPercent}% DD
              </p>
            </div>
          </div>
          <ArrowRight className="size-4 shrink-0 text-[#0B5B37] transition-transform group-hover:translate-x-0.5" />
        </Link>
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
            aria-label="Dismiss"
            className="rounded-full p-1 hover:bg-black/5 cursor-pointer"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Leader Payout Withdrawal Queue */}
      <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1ECE1] pb-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
              <Building className="size-4 shrink-0 text-[#0B5B37]" />
              <span>
                Leader Payout Withdrawal Queue ({payoutRequests.length})
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-[#6B726D]">
              Approve bank transfers from Leader earnings or reject and return
              funds to their available balance.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {pendingPayouts.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-[11px] font-bold text-[#92610B]">
                <Clock className="size-3" />
                <span>{pendingPayouts.length} pending</span>
              </span>
            )}
            <Link
              href="/admin/payouts"
              className="inline-flex items-center gap-1 rounded-full border border-[#DDD7C8] bg-[#FAF7F0] px-3 py-1 text-[11px] font-bold text-[#0B5B37] hover:bg-[#E5F4EC]"
            >
              <span>Manage all</span>
              <ArrowRight className="size-3" />
            </Link>
          </div>
        </div>

        {payoutRequests.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#6B726D]">
            No withdrawal requests submitted by Leaders yet.
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {payoutRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col justify-between gap-3.5 rounded-2xl border border-[#E7E1D3] bg-[#FAF7F0] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-mono-nums text-base font-extrabold text-[#111614]">
                      ${req.amount.toFixed(2)}
                    </span>
                    <span className="text-xs font-bold text-[#0B5B37]">
                      {req.traderName}
                    </span>
                    <span className="text-xs text-[#6B726D]">
                      ({req.traderEmail})
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                        req.status === 'PAID'
                          ? 'bg-[#E5F4EC] text-[#0B5B37]'
                          : req.status === 'REJECTED'
                            ? 'bg-[#FDF1F1] text-[#C93B2B]'
                            : 'bg-[#FEF3C7] text-[#92610B]'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  <p className="mt-1.5 break-words font-mono-nums text-[11.5px] text-[#5F6862]">
                    Bank: <strong className="text-[#111614]">{req.bankName}</strong>{' '}
                    · Account:{' '}
                    <strong className="text-[#111614]">{req.accountNumber}</strong>{' '}
                    · Requested:{' '}
                    {new Date(req.createdAt).toLocaleDateString()}
                  </p>
                </div>

                {req.status === 'PENDING' && (
                  <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
                    <button
                      type="button"
                      disabled={actionBusyId === req.id}
                      onClick={() =>
                        void handlePayoutDecision(req.id, 'REJECT_PAYOUT')
                      }
                      className="h-9 flex-1 rounded-full border border-[#F5C6C2] bg-white px-4 text-xs font-bold text-[#C93B2B] transition-colors hover:bg-[#FDF1F1] disabled:opacity-50 sm:flex-initial cursor-pointer"
                    >
                      Reject &amp; Return
                    </button>
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      disabled={actionBusyId === req.id}
                      onClick={() =>
                        void handlePayoutDecision(req.id, 'APPROVE_PAYOUT')
                      }
                      className="h-9 flex-1 rounded-full bg-[#0B5B37] px-4 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-50 sm:flex-initial cursor-pointer"
                    >
                      {actionBusyId === req.id
                        ? 'Processing...'
                        : 'Approve & Mark Paid'}
                    </motion.button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
