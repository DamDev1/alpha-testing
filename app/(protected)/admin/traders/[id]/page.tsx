'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import DashboardSidebar from '@/components/dashboard/Sidebar';
import EquityGrowthChart from '@/components/dashboard/EquityGrowthChart';
import { Badge, Button, Card, Spinner } from '@/components/ui';
import { ClosedTrade, TraderStrategy } from '@/types';
import {
  ArrowLeft,
  Server,
  ShieldCheck,
  Users,
  Check,
  X,
  Trash2,
  RotateCcw,
  History,
  CheckCircle2,
  AlertCircle,
  Eye,
  Search,
  Landmark,
} from 'lucide-react';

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
  const { user, isLoading } = useAuth();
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
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [tradeFilter, setTradeFilter] = useState<'ALL' | 'WINS' | 'LOSSES'>('ALL');
  const [symbolSearch, setSymbolSearch] = useState('');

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
    if (!isLoading) {
      if (!user) {
        router.replace('/admin/login');
      } else if (user.role !== 'ADMIN') {
        router.replace(`/dashboard/traders/${strategyId}`);
      } else {
        queueMicrotask(() => {
          void fetchTraderProfile();
        });
      }
    }
  }, [user, isLoading, router, strategyId, fetchTraderProfile]);

  const handleApprove = async () => {
    if (!data?.strategy) return;
    setActionBusy('approve');
    setFeedback(null);
    try {
      await approveStrategy(data.strategy.id);
      setFeedback({
        type: 'success',
        text: 'Real Trader approved and published live on Browse Traders.',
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
        text: 'Real Trader strategy declined and kept unlisted.',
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
        text: err instanceof Error ? err.message : 'Failed to refund subscriber',
      });
    } finally {
      setActionBusy(null);
    }
  };

  const trader = data?.strategy;
  const subscribers = data?.subscribers || [];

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

  if (isLoading || !user || user.role !== 'ADMIN') {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center gap-3 text-xs text-theme-muted">
        <Spinner size="lg" />
        <span>Verifying Admin authorization...</span>
      </div>
    );
  }

  const initialBalance = trader ? trader.initialBalance ?? trader.balance ?? 0 : 0;
  const currentBalance = trader ? trader.equity ?? trader.balance ?? 0 : 0;
  const balanceDelta = Number((currentBalance - initialBalance).toFixed(2));
  const isLiveServer = trader
    ? trader.auditScorecard?.isLiveAccount ??
      (!trader.mt5Server.toLowerCase().includes('demo') &&
        !trader.mt5Server.toLowerCase().includes('contest'))
    : true;

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      <Suspense fallback={<div className="w-64 bg-[var(--bg-surface)] hidden lg:block" />}>
        <DashboardSidebar currentTab="setup" setCurrentTab={() => {}} />
      </Suspense>

      <main className="flex-1 min-w-0 overflow-x-clip lg:ml-64 pt-14 lg:pt-0 min-h-screen flex flex-col">
        <header className="border-b border-alpha-border bg-alpha-white px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-2 sticky top-14 lg:top-0 z-20">
          <div className="flex min-w-0 items-center gap-2 text-xs">
            <Link
              href="/admin/traders"
              className="text-alpha-navy/70 hover:text-alpha-black font-semibold flex items-center gap-1 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Real Traders</span>
            </Link>
            <span className="text-alpha-navy/50 shrink-0">/</span>
            <span className="font-bold text-alpha-black truncate">
              {trader?.traderName || 'Trader Profile'}
            </span>
          </div>

          {trader && (
            <Badge
              variant={
                trader.verifiedStatus === 'VERIFIED'
                  ? 'profit'
                  : trader.verifiedStatus === 'PAUSED' || trader.verifiedStatus === 'REJECTED'
                  ? 'loss'
                  : 'warning'
              }
              size="xs"
              icon={<ShieldCheck className="w-3.5 h-3.5 shrink-0" />}
              className="shrink-0"
            >
              {trader.verifiedStatus === 'VERIFIED'
                ? 'APPROVED & LIVE'
                : trader.verifiedStatus === 'PAUSED'
                ? 'AUTO-PAUSED'
                : trader.verifiedStatus === 'REJECTED'
                ? 'DECLINED'
                : 'WAITING FOR APPROVAL'}
            </Badge>
          )}
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6 pb-24 sm:pb-24 lg:pb-8">
          {loadingProfile ? (
            <Card className="p-12 text-center text-xs text-alpha-navy/70">
              Loading Real Trader audit &amp; portfolio...
            </Card>
          ) : !trader ? (
            <Card className="p-12 text-center text-xs text-alpha-navy/70 space-y-3">
              <p className="font-bold text-sm text-alpha-black">Real Trader Not Found</p>
              <Link href="/admin/traders">
                <Button variant="primary" size="sm">
                  Back to Real Traders
                </Button>
              </Link>
            </Card>
          ) : (
            <>
              {/* ── 1. HERO PROFILE & ADMIN CONTROLS ── */}
              <div className="rounded-2xl border border-alpha-border bg-alpha-white p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  <div className="flex items-start sm:items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-alpha-navy text-alpha-orange flex items-center justify-center font-bold text-lg shrink-0">
                      {trader.traderName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-alpha-black">
                          {trader.traderName}
                        </h1>
                        <Badge
                          variant={
                            trader.verifiedStatus === 'VERIFIED'
                              ? 'profit'
                              : trader.verifiedStatus === 'PAUSED' ||
                                trader.verifiedStatus === 'REJECTED'
                              ? 'loss'
                              : 'warning'
                          }
                          size="xs"
                        >
                          {trader.verifiedStatus === 'VERIFIED'
                            ? 'VERIFIED REAL TRADER'
                            : trader.verifiedStatus === 'PAUSED'
                            ? 'AUTO-PAUSED'
                            : trader.verifiedStatus === 'REJECTED'
                            ? 'DECLINED'
                            : 'PENDING APPROVAL'}
                        </Badge>
                      </div>
                      <p className="text-xs font-semibold text-alpha-navy mt-0.5">
                        {trader.strategyTitle}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-alpha-navy/70 font-mono-nums">
                        <span className="flex items-center gap-1">
                          <Server className="w-3.5 h-3.5 text-alpha-navy" />
                          {trader.mt5Server} (#{trader.mt5Login})
                        </span>
                        <span>&bull;</span>
                        <span>Subscription Fee: ${trader.monthlyPrice}/mo</span>
                        {trader.payoutBank && (
                          <>
                            <span>&bull;</span>
                            <span className="flex items-center gap-1 font-sans">
                              <Landmark className="w-3.5 h-3.5 text-alpha-navy" />
                              {trader.payoutBank} ({trader.payoutAccount})
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Admin Action Controls */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {trader.verifiedStatus === 'PENDING_REVIEW' && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          isLoading={actionBusy === 'decline'}
                          onClick={handleDecline}
                          leftIcon={<X className="w-3.5 h-3.5" />}
                        >
                          Decline
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          isLoading={actionBusy === 'approve'}
                          onClick={handleApprove}
                          leftIcon={<Check className="w-3.5 h-3.5" />}
                        >
                          Approve &amp; Publish
                        </Button>
                      </>
                    )}

                    {(trader.verifiedStatus === 'PAUSED' ||
                      trader.verifiedStatus === 'REJECTED') && (
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={actionBusy === 'approve'}
                        onClick={handleApprove}
                        leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                      >
                        Re-Verify &amp; Publish
                      </Button>
                    )}

                    <button
                      onClick={handleDelete}
                      disabled={actionBusy === 'delete'}
                      className="px-3 py-2 rounded-lg border border-alpha-border text-alpha-navy/70 hover:text-alpha-black hover:bg-alpha-border/30 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Delete Real Trader Strategy"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Trader</span>
                    </button>
                  </div>
                </div>

                {trader.verifiedStatus === 'PENDING_REVIEW' && (
                  <div className="pt-3 border-t border-alpha-border flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder="Optional rejection reason if declining this Real Trader..."
                      className="flex-1 px-3 py-2 rounded-lg border border-alpha-border bg-alpha-white text-xs text-alpha-black placeholder:text-alpha-navy/50 focus:outline-none focus:border-alpha-navy"
                    />
                  </div>
                )}
              </div>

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

              {/* ── 2. CONNECTED CAPITAL VS CURRENT BALANCE & LIVE VERIFICATION METRICS ── */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 font-mono-nums">
                <div className="rounded-xl border border-alpha-border bg-alpha-white p-4">
                  <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                    Connected Balance
                  </span>
                  <span className="text-lg font-bold text-alpha-black mt-1 block">
                    ${initialBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 font-sans">
                    Starting MT5 capital
                  </span>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-4">
                  <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                    Current Balance
                  </span>
                  <span className="text-lg font-bold text-alpha-navy mt-1 block">
                    ${currentBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="text-[10px] text-alpha-navy font-semibold font-sans">
                    {balanceDelta >= 0
                      ? `+$${balanceDelta.toLocaleString()} since connected`
                      : `-$${Math.abs(balanceDelta).toLocaleString()} since connected`}
                  </span>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-4">
                  <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                    Live Return
                  </span>
                  <span className="text-lg font-bold text-alpha-navy mt-1 block">
                    {(trader.gainPercent || 0) >= 0 ? `+${(trader.gainPercent || 0).toFixed(1)}%` : `${(trader.gainPercent || 0).toFixed(1)}%`}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 font-sans">
                    {trader.ownershipVerified ? 'Ownership verified' : 'Ownership pending'}
                  </span>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-4">
                  <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                    Max Drawdown
                  </span>
                  <span className="text-lg font-bold text-alpha-black mt-1 block">
                    {(trader.drawdownPercent || 0).toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 font-sans">
                    Limit: 30.0% max
                  </span>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-4">
                  <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                    Win Rate
                  </span>
                  <span className="text-lg font-bold text-alpha-navy mt-1 block">
                    {(trader.winRatePercent || 0).toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 font-sans">
                    {trader.totalTrades || 0} audited trades
                  </span>
                </div>

                <div className="rounded-xl border border-alpha-border bg-alpha-white p-4">
                  <span className="text-[10px] uppercase font-semibold text-alpha-navy/70 block font-sans">
                    Broker Server
                  </span>
                  <span className="text-lg font-bold text-alpha-navy mt-1 block">
                    {isLiveServer ? 'LIVE' : 'DEMO'}
                  </span>
                  <span className="text-[10px] text-alpha-navy/60 font-sans">
                    {subscribers.filter((s) => s.status === 'ACTIVE').length} active copiers
                  </span>
                </div>
              </div>

              {/* ── 3. EQUITY GROWTH CURVE CHART ── */}
              <EquityGrowthChart
                gainPercent={trader.gainPercent}
                initialBalance={initialBalance > 0 ? initialBalance : trader.balance || 0}
                currentBalance={trader.balance}
                currentEquity={trader.equity ?? trader.balance}
                recentTrades={trader.recentTrades || []}
                winRatePercent={trader.winRatePercent}
                drawdownPercent={trader.drawdownPercent}
                totalTrades={trader.totalTrades}
              />

              {/* ── 4. COPY TRADERS CONNECTED TO THIS REAL TRADER ── */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-alpha-border pb-3">
                  <div>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                      <Users className="w-4 h-4 text-alpha-navy" />
                      <span>
                        Copy Traders Connected to This Strategy (
                        {subscribers.filter((s) => s.status === 'ACTIVE').length} active / {subscribers.length} total)
                      </span>
                    </h2>
                    <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                      See how much each Copy Trader connected with and how much they currently have in their MT5 account.
                    </p>
                  </div>
                </div>

                {subscribers.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    No Copy Traders are currently subscribed to this Real Trader.
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                    <table className="w-full min-w-[760px] text-left text-xs font-mono-nums">
                      <thead>
                        <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                          <th className="pb-2.5 pr-3 whitespace-nowrap">Copy Trader</th>
                          <th className="pb-2.5 px-2.5 whitespace-nowrap">Target MT5</th>
                          <th className="pb-2.5 px-2.5 whitespace-nowrap">Connected Capital</th>
                          <th className="pb-2.5 px-2.5 whitespace-nowrap">Current Balance</th>
                          <th className="pb-2.5 px-2.5 whitespace-nowrap">Lot Sizing</th>
                          <th className="pb-2.5 px-2.5 whitespace-nowrap">Status</th>
                          <th className="pb-2.5 pl-2.5 text-right whitespace-nowrap">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-alpha-border">
                        {subscribers.map((sub) => {
                          const diff = Number((sub.currentEquity - sub.initialBalance).toFixed(2));
                          return (
                            <tr key={sub.id} className="hover:bg-alpha-border/20">
                              <td className="py-3 pr-3 font-sans whitespace-nowrap">
                                <Link
                                  href={`/admin/copy-traders/${sub.copierUserId}`}
                                  className="font-bold text-alpha-black hover:underline block"
                                >
                                  {sub.copierName}
                                </Link>
                                <span className="text-[10px] text-alpha-navy/65">
                                  Expires {new Date(sub.expiryDate).toLocaleDateString()}
                                </span>
                              </td>
                              <td className="py-3 px-2.5 text-alpha-navy whitespace-nowrap">
                                {sub.mt5Server} (#{sub.mt5Login})
                              </td>
                              <td className="py-3 px-2.5 font-semibold text-alpha-black whitespace-nowrap">
                                ${sub.initialBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="py-3 px-2.5 whitespace-nowrap">
                                <span className="font-bold text-alpha-navy block">
                                  ${sub.currentEquity.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                                {sub.initialBalance > 0 && (
                                  <span className="text-[10px] text-alpha-navy/70">
                                    {diff >= 0
                                      ? `+$${diff.toFixed(2)}`
                                      : `-$${Math.abs(diff).toFixed(2)}`}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-2.5 text-alpha-navy whitespace-nowrap">
                                {sub.lotSizingMode === 'PROPORTIONAL'
                                  ? `${sub.lotMultiplier}x Prop`
                                  : `${sub.lotSize} Lots`}
                              </td>
                              <td className="py-3 px-2.5 font-sans whitespace-nowrap">
                                <Badge
                                  variant={
                                    sub.status === 'ACTIVE'
                                      ? 'profit'
                                      : sub.status === 'REFUNDED'
                                      ? 'warning'
                                      : 'neutral'
                                  }
                                  size="xs"
                                >
                                  {sub.status}
                                </Badge>
                              </td>
                              <td className="py-3 pl-2.5 text-right font-sans whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <Link
                                    href={`/admin/copy-traders/${sub.copierUserId}`}
                                    className="px-2.5 py-1 rounded-lg border border-alpha-border bg-alpha-white text-[11px] font-semibold text-alpha-navy hover:bg-alpha-border/30 inline-flex items-center gap-1"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Portfolio</span>
                                  </Link>
                                  {sub.status === 'ACTIVE' && (
                                    <Button
                                      variant="secondary"
                                      size="xs"
                                      isLoading={actionBusy === sub.id}
                                      onClick={() => handleRefundSubscriber(sub.id)}
                                    >
                                      Refund to Wallet
                                    </Button>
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
              </Card>

              <Card className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-alpha-border pb-3">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                    <History className="w-4 h-4 shrink-0 text-alpha-navy" />
                    <span>Trade History ({filteredTrades.length})</span>
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-initial min-w-[160px]">
                      <Search className="w-3.5 h-3.5 text-alpha-navy/50 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={symbolSearch}
                        onChange={(e) => setSymbolSearch(e.target.value)}
                        placeholder="Search symbol..."
                        className="w-full pl-8 pr-3 py-1.5 sm:py-1 rounded-lg border border-alpha-border bg-alpha-white text-base sm:text-xs text-alpha-black placeholder:text-alpha-navy/50 focus:outline-none focus:border-alpha-navy"
                      />
                    </div>

                    <div className="inline-flex rounded-lg border border-alpha-border bg-alpha-border/30 p-0.5 text-[11px] font-semibold">
                      {(['ALL', 'WINS', 'LOSSES'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setTradeFilter(f)}
                          className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                            tradeFilter === f
                              ? 'bg-alpha-navy text-alpha-white'
                              : 'text-alpha-navy/70 hover:text-alpha-navy'
                          }`}
                        >
                          {f === 'ALL' ? 'All' : f === 'WINS' ? 'Profits' : 'Losses'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {filteredTrades.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    No closed trades recorded in the audited ledger matching your filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                    <table className="w-full min-w-[640px] text-left text-xs font-mono-nums">
                      <thead>
                        <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                          <th className="pb-2 pr-3 whitespace-nowrap">Symbol</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Type</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Lots</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Entry &rarr; Exit</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Closed</th>
                          <th className="pb-2 pl-2.5 text-right whitespace-nowrap">Realized PnL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-alpha-border">
                        {filteredTrades.map((trade) => {
                          const profit = trade.profit ?? 0;
                          return (
                            <tr key={trade.id} className="hover:bg-alpha-border/20">
                              <td className="py-2.5 pr-3 font-bold text-alpha-black whitespace-nowrap">{trade.symbol}</td>
                              <td className="py-2.5 px-2.5 whitespace-nowrap">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    trade.type === 'BUY'
                                      ? 'bg-alpha-orange/25 text-alpha-navy'
                                      : 'bg-alpha-border text-alpha-navy'
                                  }`}
                                >
                                  {trade.type}
                                </span>
                              </td>
                              <td className="py-2.5 px-2.5 text-alpha-black whitespace-nowrap">{trade.lots}</td>
                              <td className="py-2.5 px-2.5 text-alpha-black whitespace-nowrap">
                                {trade.openPrice} &rarr; {trade.closePrice}
                              </td>
                              <td className="py-2.5 px-2.5 text-alpha-navy/70 whitespace-nowrap">
                                {trade.closeTime || '—'}
                              </td>
                              <td className="py-2.5 pl-2.5 text-right font-bold whitespace-nowrap">
                                <span
                                  className={
                                    profit >= 0 ? 'text-alpha-navy' : 'text-alpha-black'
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
              </Card>

              {/* ── 6. REAL TRADER WALLET HISTORY ── */}
              <Card className="space-y-4">
                <div className="flex items-center justify-between border-b border-alpha-border pb-3">
                  <div className="min-w-0">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-alpha-black flex items-center gap-2">
                      <Landmark className="w-4 h-4 shrink-0 text-alpha-navy" />
                      <span>
                        Real Trader Wallet History ({(data?.walletHistory || []).length})
                      </span>
                    </h2>
                    <p className="text-[11px] text-alpha-navy/70 mt-0.5">
                      Trader Earnings Wallet (Available: ${(data?.walletBalance || 0).toFixed(2)} &bull; Total Withdrawn: ${(data?.totalWithdrawn || 0).toFixed(2)}).
                    </p>
                  </div>
                </div>

                {!data?.walletHistory || data.walletHistory.length === 0 ? (
                  <div className="text-center py-8 text-xs text-alpha-navy/70">
                    No wallet transactions recorded for this Real Trader yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
                    <table className="w-full min-w-[600px] text-left text-xs font-mono-nums">
                      <thead>
                        <tr className="border-b border-alpha-border text-alpha-navy/70 text-[10px] uppercase font-sans">
                          <th className="pb-2 pr-3 whitespace-nowrap">Date</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Type</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Description</th>
                          <th className="pb-2 px-2.5 whitespace-nowrap">Status</th>
                          <th className="pb-2 pl-2.5 text-right whitespace-nowrap">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-alpha-border">
                        {data.walletHistory.map((tx) => (
                          <tr key={tx.id} className="hover:bg-alpha-border/20">
                            <td className="py-2.5 pr-3 text-alpha-navy/70 whitespace-nowrap">
                              {new Date(tx.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-2.5 px-2.5 font-sans whitespace-nowrap">
                              <Badge
                                variant={
                                  tx.direction === 'CREDIT' ? 'profit' : 'warning'
                                }
                                size="xs"
                              >
                                {tx.type}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-2.5 font-sans text-alpha-black min-w-[180px]">{tx.description}</td>
                            <td className="py-2.5 px-2.5 font-sans whitespace-nowrap">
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
                            <td className="py-2.5 pl-2.5 text-right font-bold text-alpha-navy whitespace-nowrap">
                              {tx.direction === 'CREDIT' ? '+' : '-'}${tx.amount.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

