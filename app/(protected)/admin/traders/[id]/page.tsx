'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  History,
  Landmark,
  RotateCcw,
  Search,
  Server,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useTrading } from '@/context/TradingContext';
import AdminShell from '@/components/admin/AdminShell';
import { DesktopGrowthCard } from '@/components/traders/LeaderCharts';
import {
  getGrowthSeries,
  ProfileTimeframe,
} from '@/components/traders/leaderAnalytics';
import { Spinner } from '@/components/ui';
import { ClosedTrade, TraderStrategy } from '@/types';

interface SubscriberRow {
  id: string;
  copierUserId: string;
  copierName: string;
  mt5Server: string;
  mt5Login: string;
  initialBalance: number;
  currentBalance: number;
  currentEquity: number;
  lotSize: number;
  lotSizingMode: string;
  lotMultiplier: number;
  monthlyPrice: number;
  platformFee: number;
  traderPayout: number;
  status: string;
  startDate: string;
  expiryDate: string;
}

interface AdminTraderProfileResponse {
  strategy: TraderStrategy & {
    traderEmail?: string;
  };
  subscribers: SubscriberRow[];
  walletBalance?: number;
  totalWithdrawn?: number;
  walletHistory?: Array<{
    id: string;
    type: string;
    direction: 'CREDIT' | 'DEBIT';
    amount: number;
    description: string;
    status: string;
    createdAt: string;
  }>;
}

export default function AdminTraderProfilePage() {
  const params = useParams();
  const router = useRouter();
  const {
    approveStrategy,
    rejectStrategy,
    deleteStrategy,
    settleSubscriptionGuaranteeCycle,
  } = useTrading();

  const strategyId = String(params?.id || '');

  const [data, setData] = useState<AdminTraderProfileResponse | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'WINS' | 'LOSSES'>(
    'ALL'
  );
  const [symbolSearch, setSymbolSearch] = useState('');
  const [timeframe, setTimeframe] = useState<ProfileTimeframe>('1M');
  const [nowMs] = useState<number>(() => Date.now());

  const fetchTraderProfile = useCallback(async () => {
    if (!strategyId) return;
    setLoadingProfile(true);
    try {
      const res = await fetch(`/api/admin/traders/${strategyId}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      // ignore
    } finally {
      setLoadingProfile(false);
    }
  }, [strategyId]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchTraderProfile();
    });
  }, [fetchTraderProfile]);

  const handleApprove = async () => {
    if (!data?.strategy) return;
    setActionBusy('approve');
    setFeedback(null);
    try {
      await approveStrategy(data.strategy.id);
      setFeedback({
        type: 'success',
        text: 'Leader approved and published live on Marketplace.',
      });
      await fetchTraderProfile();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to approve strategy',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleDecline = async () => {
    if (!data?.strategy) return;
    setActionBusy('decline');
    setFeedback(null);
    try {
      await rejectStrategy(
        data.strategy.id,
        rejectReason.trim() || 'Did not meet live MT5 verification criteria.'
      );
      setFeedback({
        type: 'success',
        text: 'Leader strategy declined and kept unlisted.',
      });
      await fetchTraderProfile();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to decline strategy',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const handleDelete = async () => {
    if (!data?.strategy) return;
    setActionBusy('delete');
    setFeedback(null);
    try {
      await deleteStrategy(data.strategy.id);
      router.push('/admin/traders');
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete strategy',
      });
      setActionBusy(null);
    }
  };

  const handleRefundSubscriber = async (subId: string) => {
    setActionBusy(subId);
    setFeedback(null);
    try {
      await settleSubscriptionGuaranteeCycle(
        subId,
        false,
        'Subscription fee refunded back to Copy Trader Wallet by Admin'
      );
      setFeedback({
        type: 'success',
        text: 'Subscription fee refunded 100% back to the Copy Trader Wallet.',
      });
      await fetchTraderProfile();
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Failed to refund subscriber',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const trader = data?.strategy;
  const subscribers = data?.subscribers || [];

  const growthSeries = useMemo(
    () => (trader ? getGrowthSeries(trader, timeframe, nowMs) : null),
    [trader, timeframe, nowMs]
  );

  const filteredTrades = useMemo(() => {
    const list: ClosedTrade[] = trader?.recentTrades || [];
    return list.filter((t) => {
      const profit = t.profit ?? 0;
      if (tradeFilter === 'WINS' && profit <= 0) return false;
      if (tradeFilter === 'LOSSES' && profit >= 0) return false;
      if (symbolSearch.trim()) {
        return t.symbol.toLowerCase().includes(symbolSearch.toLowerCase());
      }
      return true;
    });
  }, [trader, tradeFilter, symbolSearch]);

  const initialBalance = trader
    ? trader.initialBalance ?? trader.balance ?? 0
    : 0;
  const currentBalance = trader ? trader.equity ?? trader.balance ?? 0 : 0;
  const balanceDelta = Number((currentBalance - initialBalance).toFixed(2));
  const isLiveServer = trader
    ? trader.auditScorecard?.isLiveAccount ??
      (!trader.mt5Server.toLowerCase().includes('demo') &&
        !trader.mt5Server.toLowerCase().includes('contest'))
    : true;

  return (
    <AdminShell>
      <div className="space-y-6">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-semibold text-[#6B726D]"
          >
            <Link
              href="/admin/traders"
              className="inline-flex items-center gap-1 hover:text-[#0B5B37]"
            >
              <ArrowLeft className="size-3.5" />
              <span>Leaders</span>
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="truncate font-bold text-[#111614]">
              {trader?.traderName || 'Leader Profile'}
            </span>
          </nav>

          {trader && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                trader.verifiedStatus === 'VERIFIED'
                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                  : trader.verifiedStatus === 'PAUSED' ||
                      trader.verifiedStatus === 'REJECTED'
                    ? 'bg-[#FDF1F1] text-[#C93B2B]'
                    : 'bg-[#FEF3C7] text-[#92610B]'
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  trader.verifiedStatus === 'VERIFIED'
                    ? 'bg-[#0B5B37]'
                    : trader.verifiedStatus === 'PAUSED' ||
                        trader.verifiedStatus === 'REJECTED'
                      ? 'bg-[#C93B2B]'
                      : 'bg-[#D97706]'
                }`}
              />
              {trader.verifiedStatus === 'VERIFIED'
                ? 'Approved & Live'
                : trader.verifiedStatus === 'PAUSED'
                  ? 'Auto-Paused'
                  : trader.verifiedStatus === 'REJECTED'
                    ? 'Declined'
                    : 'Pending Approval'}
            </span>
          )}
        </div>

        {loadingProfile ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-[#E7E1D3] bg-white py-16 text-xs text-[#6B726D]">
            <Spinner size="md" />
            <span>Loading Leader audit &amp; portfolio...</span>
          </div>
        ) : !trader ? (
          <div className="rounded-3xl border border-[#E7E1D3] bg-white p-12 text-center shadow-xs">
            <p className="font-display text-base font-extrabold text-[#111614]">
              Leader not found
            </p>
            <Link
              href="/admin/traders"
              className="mt-4 inline-flex h-10 items-center rounded-full bg-[#0B5B37] px-5 text-xs font-bold text-white hover:bg-[#09472B]"
            >
              Back to Leaders
            </Link>
          </div>
        ) : (
          <>
            {/* ── 1. HERO PROFILE & ADMIN CONTROLS ── */}
            <section className="space-y-4 rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex items-start gap-4 sm:items-center">
                  <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-[#F7C948] font-display text-lg font-extrabold text-[#111614] shadow-xs">
                    {trader.traderName.slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="font-display text-xl font-extrabold tracking-tight text-[#111614] sm:text-2xl">
                        {trader.traderName}
                      </h1>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-[#0B5B37]">
                      {trader.strategyTitle}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono-nums text-xs text-[#5F6862]">
                      <span className="inline-flex items-center gap-1">
                        <Server className="size-3.5 text-[#0B5B37]" />
                        {trader.mt5Server} (#{trader.mt5Login})
                      </span>
                      <span>·</span>
                      <span>Fee: ${trader.monthlyPrice}/mo</span>
                      {trader.payoutBank && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-sans">
                            <Landmark className="size-3.5 text-[#0B5B37]" />
                            {trader.payoutBank} ({trader.payoutAccount})
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Admin Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {trader.verifiedStatus === 'PENDING_REVIEW' && (
                    <>
                      <button
                        type="button"
                        disabled={actionBusy === 'decline'}
                        onClick={() => void handleDecline()}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#F5C6C2] bg-white px-4 text-xs font-bold text-[#C93B2B] transition-colors hover:bg-[#FDF1F1] disabled:opacity-50 cursor-pointer"
                      >
                        <X className="size-3.5" />
                        <span>
                          {actionBusy === 'decline' ? 'Declining...' : 'Decline'}
                        </span>
                      </button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        disabled={actionBusy === 'approve'}
                        onClick={() => void handleApprove()}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="size-3.5" />
                        <span>
                          {actionBusy === 'approve'
                            ? 'Approving...'
                            : 'Approve & publish'}
                        </span>
                      </motion.button>
                    </>
                  )}

                  {(trader.verifiedStatus === 'PAUSED' ||
                    trader.verifiedStatus === 'REJECTED') && (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      disabled={actionBusy === 'approve'}
                      onClick={() => void handleApprove()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0B5B37] px-5 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-[#09472B] disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="size-3.5" />
                      <span>Re-verify &amp; publish</span>
                    </motion.button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={actionBusy === 'delete'}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-4 text-xs font-bold text-[#C93B2B] transition-colors hover:bg-[#C93B2B] hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    <span>
                      {actionBusy === 'delete' ? 'Deleting...' : 'Delete'}
                    </span>
                  </button>
                </div>
              </div>

              {trader.verifiedStatus === 'PENDING_REVIEW' && (
                <div className="border-t border-[#F1ECE1] pt-3.5">
                  <input
                    type="text"
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Optional decline reason if rejecting this Leader..."
                    className="h-10 w-full rounded-full border border-[#DDD7C8] bg-[#FAF7F0] px-4 text-xs text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                  />
                </div>
              )}
            </section>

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

            {/* ── 2. 6 KPI METRICS ── */}
            <div className="grid grid-cols-2 gap-3 font-mono-nums sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
                  Connected balance
                </span>
                <span className="mt-1 block font-display text-lg font-extrabold text-[#111614]">
                  $
                  {initialBalance.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="font-sans text-[10.5px] text-[#7A827D]">
                  Starting MT5 capital
                </span>
              </div>

              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
                  Current balance
                </span>
                <span className="mt-1 block font-display text-lg font-extrabold text-[#0B5B37]">
                  $
                  {currentBalance.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span
                  className={`font-sans text-[10.5px] font-semibold ${
                    balanceDelta >= 0 ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                  }`}
                >
                  {balanceDelta >= 0
                    ? `+$${balanceDelta.toLocaleString()} delta`
                    : `-$${Math.abs(balanceDelta).toLocaleString()} delta`}
                </span>
              </div>

              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
                  Live return
                </span>
                <span
                  className={`mt-1 block font-display text-lg font-extrabold ${
                    (trader.gainPercent || 0) >= 0
                      ? 'text-[#0B5B37]'
                      : 'text-[#C93B2B]'
                  }`}
                >
                  {(trader.gainPercent || 0) >= 0
                    ? `+${(trader.gainPercent || 0).toFixed(1)}%`
                    : `${(trader.gainPercent || 0).toFixed(1)}%`}
                </span>
                <span className="font-sans text-[10.5px] text-[#7A827D]">
                  {trader.ownershipVerified
                    ? 'Ownership verified'
                    : 'Ownership pending'}
                </span>
              </div>

              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
                  Drawdown
                </span>
                <span className="mt-1 block font-display text-lg font-extrabold text-[#111614]">
                  {(trader.drawdownPercent || 0).toFixed(1)}%
                </span>
                <span className="font-sans text-[10.5px] text-[#7A827D]">
                  Limit: 30.0% max
                </span>
              </div>

              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
                  Win rate
                </span>
                <span className="mt-1 block font-display text-lg font-extrabold text-[#0B5B37]">
                  {(trader.winRatePercent || 0).toFixed(1)}%
                </span>
                <span className="font-sans text-[10.5px] text-[#7A827D]">
                  {trader.totalTrades || 0} audited trades
                </span>
              </div>

              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
                <span className="block font-sans text-[11px] font-semibold text-[#6B726D]">
                  Broker server
                </span>
                <span
                  className={`mt-1 block font-display text-lg font-extrabold ${
                    isLiveServer ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                  }`}
                >
                  {isLiveServer ? 'LIVE' : 'DEMO'}
                </span>
                <span className="font-sans text-[10.5px] text-[#7A827D]">
                  {subscribers.filter((s) => s.status === 'ACTIVE').length}{' '}
                  active copiers
                </span>
              </div>
            </div>

            {/* ── 3. ACCOUNT GROWTH CHART ── */}
            {growthSeries && (
              <DesktopGrowthCard
                series={growthSeries}
                timeframe={timeframe}
                onTimeframeChange={setTimeframe}
              />
            )}

            {/* ── 4. CONNECTED COPIERS ── */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="border-b border-[#F1ECE1] pb-4">
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                  <Users className="size-4 text-[#0B5B37]" />
                  <span>
                    Connected Copy Traders (
                    {subscribers.filter((s) => s.status === 'ACTIVE').length}{' '}
                    active / {subscribers.length} total)
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-[#6B726D]">
                  Inspect connected MT5 equity, lot sizing, and issue wallet
                  refunds if required.
                </p>
              </div>

              {subscribers.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6B726D]">
                  No Copy Traders are currently subscribed to this Leader.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left font-mono-nums text-xs">
                    <thead>
                      <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                        <th className="pb-3 pr-3">Copy Trader</th>
                        <th className="px-2.5 pb-3">Target MT5</th>
                        <th className="px-2.5 pb-3">Connected capital</th>
                        <th className="px-2.5 pb-3">Current balance</th>
                        <th className="px-2.5 pb-3">Lot sizing</th>
                        <th className="px-2.5 pb-3">Status</th>
                        <th className="pb-3 pl-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECE1]">
                      {subscribers.map((sub) => {
                        const diff = Number(
                          (sub.currentEquity - sub.initialBalance).toFixed(2)
                        );
                        return (
                          <tr
                            key={sub.id}
                            className="transition-colors hover:bg-[#FAF7F0]"
                          >
                            <td className="whitespace-nowrap py-3 pr-3 font-sans">
                              <Link
                                href={`/admin/copy-traders/${sub.copierUserId}`}
                                className="block font-extrabold text-[#111614] hover:text-[#0B5B37] hover:underline"
                              >
                                {sub.copierName}
                              </Link>
                              <span className="text-[10.5px] text-[#6B726D]">
                                Expires{' '}
                                {new Date(sub.expiryDate).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-3 text-[#5F6862]">
                              {sub.mt5Server} (#{sub.mt5Login})
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-3 font-semibold text-[#111614]">
                              $
                              {sub.initialBalance.toLocaleString('en-US', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-3">
                              <span className="block font-extrabold text-[#0B5B37]">
                                $
                                {sub.currentEquity.toLocaleString('en-US', {
                                  minimumFractionDigits: 2,
                                  maximumFractionDigits: 2,
                                })}
                              </span>
                              {sub.initialBalance > 0 && (
                                <span
                                  className={`text-[10.5px] font-semibold ${
                                    diff >= 0
                                      ? 'text-[#0B5B37]'
                                      : 'text-[#C93B2B]'
                                  }`}
                                >
                                  {diff >= 0
                                    ? `+$${diff.toFixed(2)}`
                                    : `-$${Math.abs(diff).toFixed(2)}`}
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-3 text-[#111614]">
                              {sub.lotSizingMode === 'PROPORTIONAL'
                                ? `${sub.lotMultiplier}x Prop`
                                : `${sub.lotSize} Lots`}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-3 font-sans">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                  sub.status === 'ACTIVE'
                                    ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                    : sub.status === 'REFUNDED'
                                      ? 'bg-[#FEF3C7] text-[#92610B]'
                                      : 'bg-[#F1ECE1] text-[#5F6862]'
                                }`}
                              >
                                {sub.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap py-3 pl-2.5 text-right font-sans">
                              <div className="inline-flex items-center gap-2">
                                <Link
                                  href={`/admin/copy-traders/${sub.copierUserId}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-full border border-[#DDD7C8] bg-white px-3 text-[11px] font-bold text-[#111614] hover:border-[#0B5B37]/40 hover:text-[#0B5B37]"
                                >
                                  <Eye className="size-3" />
                                  <span>Portfolio</span>
                                </Link>
                                {sub.status === 'ACTIVE' && (
                                  <button
                                    type="button"
                                    disabled={actionBusy === sub.id}
                                    onClick={() =>
                                      void handleRefundSubscriber(sub.id)
                                    }
                                    className="inline-flex h-8 items-center rounded-full border border-[#F5C6C2] bg-[#FDF1F1] px-3 text-[11px] font-bold text-[#C93B2B] hover:bg-[#C93B2B] hover:text-white disabled:opacity-50 cursor-pointer"
                                  >
                                    {actionBusy === sub.id
                                      ? 'Refunding...'
                                      : 'Refund to Wallet'}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* ── 5. TRADE HISTORY ── */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-3 border-b border-[#F1ECE1] pb-4 sm:flex-row sm:items-center">
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                  <History className="size-4 text-[#0B5B37]" />
                  <span>Trade History ({filteredTrades.length})</span>
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-[160px] flex-1 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#6B726D]" />
                    <input
                      type="text"
                      value={symbolSearch}
                      onChange={(e) => setSymbolSearch(e.target.value)}
                      placeholder="Search symbol..."
                      className="h-9 w-full rounded-full border border-[#DDD7C8] bg-[#FAF7F0] pl-8 pr-3 text-xs text-[#111614] placeholder:text-[#8A928C] focus:border-[#0B5B37] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="inline-flex rounded-full bg-[#EDE7D7] p-0.5 text-[11px] font-bold">
                    {(['ALL', 'WINS', 'LOSSES'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTradeFilter(f)}
                        className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                          tradeFilter === f
                            ? 'bg-[#0B5B37] text-white'
                            : 'text-[#4B554F] hover:text-[#111614]'
                        }`}
                      >
                        {f === 'ALL'
                          ? 'All'
                          : f === 'WINS'
                            ? 'Profits'
                            : 'Losses'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {filteredTrades.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6B726D]">
                  No closed trades recorded matching your filter.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left font-mono-nums text-xs">
                    <thead>
                      <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                        <th className="pb-2.5 pr-3">Symbol</th>
                        <th className="px-2.5 pb-2.5">Side</th>
                        <th className="px-2.5 pb-2.5">Lots</th>
                        <th className="px-2.5 pb-2.5">Entry → Exit</th>
                        <th className="px-2.5 pb-2.5">Closed</th>
                        <th className="pb-2.5 pl-2.5 text-right">
                          Realized PnL
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECE1]">
                      {filteredTrades.map((trade) => {
                        const profit = trade.profit ?? 0;
                        return (
                          <tr
                            key={trade.id}
                            className="transition-colors hover:bg-[#FAF7F0]"
                          >
                            <td className="whitespace-nowrap py-2.5 pr-3 font-extrabold text-[#111614]">
                              {trade.symbol}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                  trade.type === 'BUY'
                                    ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                    : 'bg-[#FDF1F1] text-[#C93B2B]'
                                }`}
                              >
                                {trade.type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5 text-[#111614]">
                              {trade.lots}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5 text-[#5F6862]">
                              {trade.openPrice} → {trade.closePrice}
                            </td>
                            <td className="whitespace-nowrap px-2.5 py-2.5 text-[#6B726D]">
                              {trade.closeTime || '—'}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pl-2.5 text-right font-extrabold">
                              <span
                                className={
                                  profit >= 0
                                    ? 'text-[#0B5B37]'
                                    : 'text-[#C93B2B]'
                                }
                              >
                                {profit >= 0
                                  ? `+$${profit.toFixed(2)}`
                                  : `-$${Math.abs(profit).toFixed(2)}`}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* ── 6. LEADER WALLET HISTORY ── */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="border-b border-[#F1ECE1] pb-4">
                <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-[#111614]">
                  <Landmark className="size-4 text-[#0B5B37]" />
                  <span>
                    Leader Earnings Wallet History (
                    {(data?.walletHistory || []).length})
                  </span>
                </h2>
                <p className="mt-0.5 font-mono-nums text-xs text-[#6B726D]">
                  Available:{' '}
                  <strong className="text-[#0B5B37]">
                    ${(data?.walletBalance || 0).toFixed(2)}
                  </strong>{' '}
                  · Total Withdrawn:{' '}
                  <strong className="text-[#111614]">
                    ${(data?.totalWithdrawn || 0).toFixed(2)}
                  </strong>
                </p>
              </div>

              {!data?.walletHistory || data.walletHistory.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6B726D]">
                  No wallet transactions recorded for this Leader yet.
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left font-mono-nums text-xs">
                    <thead>
                      <tr className="border-b border-[#F1ECE1] font-sans text-[11px] font-bold text-[#6B726D]">
                        <th className="pb-2.5 pr-3">Date</th>
                        <th className="px-2.5 pb-2.5">Type</th>
                        <th className="px-2.5 pb-2.5">Description</th>
                        <th className="px-2.5 pb-2.5">Status</th>
                        <th className="pb-2.5 pl-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1ECE1]">
                      {data.walletHistory.map((tx) => (
                        <tr
                          key={tx.id}
                          className="transition-colors hover:bg-[#FAF7F0]"
                        >
                          <td className="whitespace-nowrap py-2.5 pr-3 text-[#6B726D]">
                            {new Date(tx.createdAt).toLocaleDateString()}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-sans">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                tx.direction === 'CREDIT'
                                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                  : 'bg-[#FEF3C7] text-[#92610B]'
                              }`}
                            >
                              {tx.type}
                            </span>
                          </td>
                          <td className="min-w-[180px] px-2.5 py-2.5 font-sans text-[#111614]">
                            {tx.description}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-sans">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                                tx.status === 'COMPLETED'
                                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                                  : tx.status === 'FAILED'
                                    ? 'bg-[#FDF1F1] text-[#C93B2B]'
                                    : 'bg-[#FEF3C7] text-[#92610B]'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td
                            className={`whitespace-nowrap py-2.5 pl-2.5 text-right font-extrabold ${
                              tx.direction === 'CREDIT'
                                ? 'text-[#0B5B37]'
                                : 'text-[#111614]'
                            }`}
                          >
                            {tx.direction === 'CREDIT' ? '+' : '-'}$
                            {tx.amount.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
