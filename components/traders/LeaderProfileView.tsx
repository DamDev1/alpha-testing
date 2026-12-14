'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MotionConfig, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Bot,
  CheckCircle2,
  ChevronLeft,
  Eye,
  Info,
  MessageSquare,
  PenSquare,
  Square,
  Star,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useTrading } from '@/context/TradingContext';
import { useCopierAccounts, useStrategy, useSubmitReview } from '@/lib/queries';
import CopierTopNav from '@/components/copier/CopierTopNav';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import NotificationDrawer from '@/components/dashboard/NotificationDrawer';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';
import { BuySyncAgentModal } from '@/components/copier/BuySyncAgentModal';
import { LeaderReviewModal } from './LeaderReviewModal';
import { StopCopyingModal } from './StopCopyingModal';
import { Spinner } from '@/components/ui';
import { ClosedTrade, CopierReview, TraderStrategy } from '@/types';
import {
  formatRelativeTime,
  formatTradingSince,
  getGrowthSeries,
  getMonthlyReturns,
  getPairBreakdown,
  getRiskBreakdown,
  getRiskMeta,
  getTraderInitials,
  ProfileTimeframe,
} from './leaderAnalytics';
import {
  DesktopGrowthCard,
  MobileGrowthHeroCard,
  MonthlyReturnCard,
  PairsTradedCard,
  RiskProfileCard,
} from './LeaderCharts';

interface LeaderProfileViewProps {
  traderId: string;
}

function formatSignedTradeMoney(profit: number): string {
  const abs = Math.abs(profit).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return profit < 0 ? `-$${abs}` : `+$${abs}`;
}

export default function LeaderProfileView({ traderId }: LeaderProfileViewProps) {
  const router = useRouter();
  const { user } = useAuth();
  const {
    strategies,
    subscriptions,
    openPositions,
    cancelSubscription,
    alert,
    clearAlert,
  } = useTrading();
  const isCopier = user?.role === 'COPIER';

  const { data: directTrader, isLoading: loadingDirect } = useStrategy(traderId);
  const dbTrader = strategies.find((s) => s.id === traderId);
  const trader: TraderStrategy | undefined = directTrader || dbTrader;

  const {
    data: accountsData,
    isLoading: accountsLoading,
    refetch: refetchAccounts,
  } = useCopierAccounts();

  const maxAgents = typeof accountsData?.maxAllowed === 'number' ? accountsData.maxAllowed : 0;
  const openSlots =
    typeof accountsData?.openAgentSlots === 'number'
      ? accountsData.openAgentSlots
      : Math.max(0, maxAgents - subscriptions.filter((s) => s.status === 'ACTIVE').length);
  const agentPrice = accountsData?.agentPrice ?? 10;

  const [timeframe, setTimeframe] = useState<ProfileTimeframe>('1M');
  const [showAllTrades, setShowAllTrades] = useState(false);
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);
  const [isStopModalOpen, setIsStopModalOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Reviews modal state
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewsList, setReviewsList] = useState<CopierReview[]>([]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (user?.role === 'ADMIN' && traderId) {
      router.replace(`/admin/traders/${traderId}`);
    }
  }, [user, traderId, router]);

  useEffect(() => {
    const nextReviews = trader?.reviews || [];
    queueMicrotask(() => {
      setReviewsList(nextReviews);
    });
  }, [trader]);

  const submitReviewMutation = useSubmitReview(trader?.id || '');

  const activeSubscriptionsForTrader = useMemo(
    () =>
      trader
        ? subscriptions.filter(
            (s) => s.strategyId === trader.id && s.status === 'ACTIVE'
          )
        : [],
    [subscriptions, trader]
  );
  const isAlreadyCopying = activeSubscriptionsForTrader.length > 0;
  const primaryActiveSub = activeSubscriptionsForTrader[0] || null;
  const activeExpiryLabel = useMemo(() => {
    if (!primaryActiveSub) return null;
    const raw = primaryActiveSub.expiryDate || primaryActiveSub.startDate;
    if (!raw) return null;
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    const expiry = primaryActiveSub.expiryDate
      ? parsed
      : new Date(parsed.getTime() + 30 * 24 * 60 * 60 * 1000);
    return expiry.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  }, [primaryActiveSub]);

  const growthSeries = useMemo(
    () => (trader ? getGrowthSeries(trader, timeframe, nowMs) : null),
    [trader, timeframe, nowMs]
  );

  const monthlyReturns = useMemo(
    () => (trader ? getMonthlyReturns(trader) : null),
    [trader]
  );

  const pairBreakdown = useMemo(
    () => (trader ? getPairBreakdown(trader) : null),
    [trader]
  );

  const riskBreakdown = useMemo(
    () => (trader ? getRiskBreakdown(trader, nowMs) : null),
    [trader, nowMs]
  );

  const tradesList: ClosedTrade[] = trader?.recentTrades || [];
  const visibleTrades = showAllTrades ? tradesList : tradesList.slice(0, 5);
  const lastTrade = trader?.lastTrade || (tradesList.length > 0 ? tradesList[0] : null);

  const avgRating =
    reviewsList.length > 0
      ? (reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length).toFixed(1)
      : null;

  const handlePrimaryCtaClick = () => {
    if (!isCopier || !trader) return;
    if (isAlreadyCopying) {
      setIsStopModalOpen(true);
      return;
    }
    if (trader.verifiedStatus !== 'VERIFIED') return;
    setIsSubscribeOpen(true);
  };

  const handleConfirmStopCopying = async (
    subscriptionId: string,
    closeOpenPositions: boolean
  ) => {
    await cancelSubscription(subscriptionId, { closeOpenPositions });
    refetchAccounts();
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim() || !trader || !isCopier) return;

    const newRev: CopierReview = {
      id: `rev_${Date.now()}`,
      author: user?.name || 'Verified Copier',
      verifiedDuration: isAlreadyCopying ? 'Active Copier' : 'Verified Member',
      rating: reviewRating,
      date: 'Just now',
      comment: reviewComment.trim(),
    };

    setReviewsList((prev) => [newRev, ...prev]);
    setReviewComment('');
    setIsReviewModalOpen(false);

    try {
      await submitReviewMutation.mutateAsync({
        author: newRev.author,
        rating: reviewRating,
        comment: newRev.comment,
        verifiedDuration: newRev.verifiedDuration,
      });
    } catch (err) {
      console.error('Failed to save review to database:', err);
    }
  };

  if (loadingDirect && !trader) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />
        <div className="flex flex-col items-center justify-center gap-3 py-28 text-xs text-[#6B726D]">
          <Spinner size="lg" />
          <span>Loading leader profile...</span>
        </div>
      </div>
    );
  }

  if (!trader || !growthSeries || !monthlyReturns || !pairBreakdown || !riskBreakdown) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />
        <main className="mx-auto flex max-w-md flex-col items-center px-4 py-20 text-center">
          <div className="w-full rounded-3xl border border-[#E7E1D3] bg-white p-8 shadow-xs">
            <AlertCircle className="mx-auto size-10 text-[#8A928C]" />
            <h1 className="mt-3 text-lg font-extrabold text-[#111614]">
              Leader not found
            </h1>
            <p className="mt-1 text-xs text-[#6B726D]">
              This strategy could not be found in the verified MT5 ledger.
            </p>
            <Link
              href="/browse-traders"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0B5B37] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#09472B]"
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to marketplace</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const riskMeta = getRiskMeta(trader.drawdownPercent ?? 0);
  const canSubscribeNow = isCopier && trader.verifiedStatus === 'VERIFIED';
  const headlinePositive = growthSeries.headlineReturnPercent >= 0;

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#FAF7F0] text-[#111614] antialiased selection:bg-[#FACC15]/40 selection:text-[#111614]">
        <CopierTopNav onOpenNotifications={() => setIsNotificationOpen(true)} />

        <main
          className={`mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 sm:pt-7 lg:px-8 ${
            isCopier ? 'pb-40 md:pb-16' : 'pb-28 md:pb-16'
          }`}
        >
          {/* Back Bar */}
          <div className="flex items-center justify-between gap-3">
            <Link
              href={user?.role === 'TRADER' ? '/leaderboard' : '/browse-traders'}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B5B37] transition-colors hover:text-[#08462A]"
            >
              <ChevronLeft className="size-4 md:hidden" />
              <ArrowLeft className="hidden size-3.5 md:block" />
              <span className="md:hidden text-sm font-extrabold text-[#111614]">
                Leader profile
              </span>
              <span className="hidden md:inline">
                {user?.role === 'TRADER' ? 'Back to leaderboard' : 'Back to marketplace'}
              </span>
            </Link>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                trader.verifiedStatus === 'VERIFIED'
                  ? 'bg-[#E5F4EC] text-[#0B5B37]'
                  : trader.verifiedStatus === 'PAUSED' || trader.verifiedStatus === 'REJECTED'
                    ? 'bg-[#FDECEC] text-[#B91C1C]'
                    : 'bg-[#FEF3C7] text-[#92610B]'
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  trader.verifiedStatus === 'VERIFIED'
                    ? 'bg-[#0B5B37]'
                    : trader.verifiedStatus === 'PAUSED' || trader.verifiedStatus === 'REJECTED'
                      ? 'bg-[#C93B2B]'
                      : 'bg-[#D97706]'
                }`}
              />
              {trader.verifiedStatus === 'VERIFIED'
                ? 'MT5 linked, view only'
                : trader.verifiedStatus === 'PAUSED'
                  ? 'Auto-paused'
                  : trader.verifiedStatus === 'REJECTED'
                    ? 'Unlisted'
                    : 'Under verification'}
            </span>
          </div>

          {/* System Alert Banner */}
          {alert && (
            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#E6E2D8] bg-white px-4 py-3 text-xs font-medium text-[#111614] shadow-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                {alert.type === 'success' && (
                  <CheckCircle2 className="size-4 shrink-0 text-[#0B5B37]" />
                )}
                {(alert.type === 'error' || alert.type === 'warning') && (
                  <AlertCircle className="size-4 shrink-0 text-[#C93B2B]" />
                )}
                {alert.type === 'info' && (
                  <Info className="size-4 shrink-0 text-[#0B5B37]" />
                )}
                <span className="min-w-0 break-words">{alert.message}</span>
              </div>
              <button
                type="button"
                onClick={clearAlert}
                aria-label="Dismiss alert"
                className="shrink-0 rounded-full p-1 text-[#6B726D] transition-colors hover:bg-[#FAF7F0] hover:text-[#111614] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
          )}

          {/* Unlisted / Verification Warning Banner */}
          {trader.verifiedStatus !== 'VERIFIED' && (
            <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#F3D56A] bg-[#FEF9E3] px-4 py-3.5 text-xs text-[#111614]">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#9A6B16]" />
              <div>
                <p className="font-extrabold">
                  {trader.verifiedStatus === 'PAUSED'
                    ? 'Strategy paused by risk controls'
                    : trader.verifiedStatus === 'REJECTED'
                      ? 'Unlisted profile — verification declined'
                      : 'Unlisted profile — account under verification'}
                </p>
                <p className="mt-0.5 text-[#5F6862]">
                  {trader.rejectionReason ||
                    'This leader is not currently open for new subscriptions.'}
                </p>
              </div>
            </div>
          )}

          {/* ── DESKTOP HERO ROW (Warm Cream & Forest Green — NO dark slate) ── */}
          <div className="mt-5 hidden gap-5 md:grid md:grid-cols-12">
            {/* Left Identity Card */}
            <div className="col-span-8 flex items-center gap-4 rounded-3xl border border-[#E7E1D3] bg-white p-6 shadow-xs">
              <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-[#F7C948] font-display text-xl font-extrabold text-[#111614] shadow-xs">
                {getTraderInitials(trader.traderName)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate text-2xl font-extrabold tracking-tight text-[#111614]">
                    {trader.traderName}
                  </h1>
                  {trader.verifiedStatus === 'VERIFIED' && (
                    <BadgeCheck
                      aria-label="Verified leader"
                      className="size-5 shrink-0 fill-[#0B5B37] text-white"
                    />
                  )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${riskMeta.badgeClass}`}
                  >
                    {riskMeta.label}
                  </span>
                </div>

                <p className="mt-1 line-clamp-2 text-sm text-[#4F5852]">
                  {trader.description || trader.strategyTitle}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7A827D]">
                  <span>{formatTradingSince(trader.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Last trade{' '}
                    {lastTrade
                      ? formatRelativeTime(lastTrade.closeTime, nowMs)
                      : 'pending'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{trader.mt5Server}</span>
                </div>
              </div>
            </div>

            {/* Right CTA Card (Copy Trader vs Real Trader View-Only) */}
            <div
              className={`col-span-4 flex flex-col justify-center rounded-3xl border-[1.5px] bg-white p-6 shadow-xs ${
                isAlreadyCopying ? 'border-[#C93B2B]/40' : 'border-[#0B5B37]'
              }`}
            >
              {isCopier ? (
                <>
                  {isAlreadyCopying && (
                    <div className="mb-3 flex items-center justify-center">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F4EC] px-3 py-1 text-[11px] font-bold text-[#0B5B37]">
                        <span className="size-1.5 rounded-full bg-[#0B5B37]" />
                        <span>
                          Currently copying
                          {activeExpiryLabel ? ` · Paid until ${activeExpiryLabel}` : ''}
                        </span>
                      </span>
                    </div>
                  )}

                  <motion.button
                    type="button"
                    whileTap={
                      isAlreadyCopying || canSubscribeNow
                        ? { scale: 0.98 }
                        : undefined
                    }
                    disabled={!isAlreadyCopying && !canSubscribeNow}
                    onClick={handlePrimaryCtaClick}
                    className={`flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-extrabold shadow-xs transition-colors disabled:cursor-not-allowed cursor-pointer ${
                      isAlreadyCopying
                        ? 'border border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B] hover:bg-[#C93B2B] hover:text-white'
                        : 'bg-[#0B5B37] text-white hover:bg-[#09472B] disabled:bg-[#C6D1CA]'
                    }`}
                  >
                    {isAlreadyCopying ? (
                      <>
                        <Square className="size-3.5 fill-current" />
                        <span>Stop copying</span>
                      </>
                    ) : trader.verifiedStatus === 'VERIFIED' ? (
                      <span>Copy {trader.traderName}</span>
                    ) : (
                      <span>Not open for copying</span>
                    )}
                  </motion.button>

                  {isAlreadyCopying ? (
                    <p className="mt-3 text-center text-xs leading-relaxed text-[#5F6862]">
                      Connected on{' '}
                      <strong className="font-mono-nums text-[#111614]">
                        MT5 #{primaryActiveSub?.mt5Login}
                      </strong>
                      . Stopping frees up your Sync Agent right away.
                    </p>
                  ) : (
                    <p className="mt-3 text-center text-xs leading-relaxed text-[#5F6862]">
                      Fee <strong className="font-mono-nums text-[#111614]">${trader.monthlyPrice}/mo</strong> · Uses 1 agent (${agentPrice}/mo).{' '}
                      {!accountsLoading && accountsData !== undefined && (
                        maxAgents > 0 ? (
                          <span className="font-semibold text-[#0B5B37]">
                            You have {openSlots} open {openSlots === 1 ? 'slot' : 'slots'}.
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setIsAgentModalOpen(true)}
                            className="font-bold text-[#0B5B37] underline underline-offset-2 cursor-pointer"
                          >
                            Get an agent first.
                          </button>
                        )
                      )}
                    </p>
                  )}
                </>
              ) : (
                <div className="space-y-2 text-center">
                  <span className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#EFEAD8] px-3 py-1 text-xs font-bold text-[#5E521C]">
                    <Eye className="size-3.5" />
                    <span>Real Trader · View only</span>
                  </span>
                  <p className="text-xs leading-relaxed text-[#5F6862]">
                    Real Traders can inspect leader stats and rankings, but cannot copy other strategies.
                  </p>
                  <p className="font-mono-nums text-xs font-extrabold text-[#111614]">
                    Strategy fee: ${trader.monthlyPrice}/mo
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* ── DESKTOP 5-STAT ROW ── */}
          <div className="mt-4 hidden grid-cols-5 gap-3.5 md:grid">
            <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Return, {growthSeries.periodLabel}
              </span>
              <div className="mt-1.5 flex items-center gap-1.5">
                {headlinePositive ? (
                  <TrendingUp className="size-4 text-[#0B5B37]" />
                ) : (
                  <TrendingDown className="size-4 text-[#C93B2B]" />
                )}
                <span
                  className={`font-display font-mono-nums text-2xl font-extrabold ${
                    headlinePositive ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                  }`}
                >
                  {headlinePositive
                    ? `+${growthSeries.headlineReturnPercent.toFixed(1)}%`
                    : `${growthSeries.headlineReturnPercent.toFixed(1)}%`}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Drawdown
              </span>
              <span className="mt-1.5 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                {(trader.drawdownPercent ?? 0).toFixed(1)}%
              </span>
            </div>

            <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Win rate
              </span>
              <span className="mt-1.5 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                {(trader.winRatePercent ?? 0).toFixed(0)}%
              </span>
            </div>

            <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                Trades each week
              </span>
              <span className="mt-1.5 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                {riskBreakdown.tradesPerWeek}
              </span>
            </div>

            <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4 shadow-xs">
              <span className="text-[11px] font-semibold text-[#6B726D]">
                People copying
              </span>
              <span className="mt-1.5 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                {trader.subscribersCount ?? 0}
              </span>
            </div>
          </div>

          {/* ── MOBILE HERO (Matches Images 2 & 3) ── */}
          <div className="mt-4 space-y-4 md:hidden">
            <div className="flex items-start gap-3.5">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[#F7C948] font-display text-lg font-extrabold text-[#111614] shadow-xs">
                {getTraderInitials(trader.traderName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h1 className="truncate text-2xl font-extrabold tracking-tight text-[#111614]">
                    {trader.traderName}
                  </h1>
                  {trader.verifiedStatus === 'VERIFIED' && (
                    <BadgeCheck className="size-5 shrink-0 fill-[#0B5B37] text-white" />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#5F6862]">
                  {trader.description || trader.strategyTitle}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${riskMeta.badgeClass}`}
                  >
                    {riskMeta.label}
                  </span>
                  {!isCopier && (
                    <span className="rounded-full bg-[#EFEAD8] px-2.5 py-0.5 text-[11px] font-bold text-[#5E521C]">
                      View only
                    </span>
                  )}
                </div>
              </div>
            </div>

            <MobileGrowthHeroCard
              series={growthSeries}
              timeframe={timeframe}
              onTimeframeChange={setTimeframe}
            />

            {/* Mobile 2x2 Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4">
                <span className="text-xs font-medium text-[#6B726D]">Drawdown</span>
                <span className="mt-1 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                  {(trader.drawdownPercent ?? 0).toFixed(1)}%
                </span>
              </div>
              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4">
                <span className="text-xs font-medium text-[#6B726D]">Win rate</span>
                <span className="mt-1 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                  {(trader.winRatePercent ?? 0).toFixed(0)}%
                </span>
              </div>
              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4">
                <span className="text-xs font-medium text-[#6B726D]">Trades each week</span>
                <span className="mt-1 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                  {riskBreakdown.tradesPerWeek}
                </span>
              </div>
              <div className="rounded-2xl border border-[#E7E1D3] bg-white p-4">
                <span className="text-xs font-medium text-[#6B726D]">People copying</span>
                <span className="mt-1 block font-display font-mono-nums text-2xl font-extrabold text-[#111614]">
                  {trader.subscribersCount ?? 0}
                </span>
              </div>
            </div>

            <p className="text-xs text-[#6B726D]">
              {formatTradingSince(trader.createdAt)} · Last trade{' '}
              {lastTrade ? formatRelativeTime(lastTrade.closeTime, nowMs) : 'pending'}
            </p>
          </div>

          {/* ── DESKTOP ACCOUNT GROWTH CURVE ── */}
          <div className="mt-5">
            <DesktopGrowthCard
              series={growthSeries}
              timeframe={timeframe}
              onTimeframeChange={setTimeframe}
            />
          </div>

          {/* ── ROW 2: MONTHLY RETURNS + HOW RISKY IS IT? ── */}
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            <MonthlyReturnCard data={monthlyReturns} />
            <RiskProfileCard
              risk={riskBreakdown}
              totalTrades={trader.totalTrades ?? tradesList.length}
            />
          </div>

          {/* ── ROW 3: WHAT THEY TRADE + LATEST CLOSED TRADES ── */}
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            <PairsTradedCard data={pairBreakdown} />

            {/* Latest Closed Trades Card */}
            <section className="rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#111614]">
                    Latest closed trades
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B726D]">
                    Real MT5 audited results
                  </p>
                </div>
                {tradesList.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllTrades((prev) => !prev)}
                    className="text-xs font-bold text-[#0B5B37] hover:underline cursor-pointer"
                  >
                    {showAllTrades ? 'Show less' : `Show all (${tradesList.length})`}
                  </button>
                )}
              </div>

              {visibleTrades.length > 0 ? (
                <div className="mt-4 divide-y divide-[#F1ECE1]">
                  {visibleTrades.map((trade) => {
                    const isProfit = (trade.profit ?? 0) >= 0;
                    return (
                      <div
                        key={trade.id}
                        className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`size-2 shrink-0 rounded-full ${
                                trade.type === 'BUY' ? 'bg-[#0B5B37]' : 'bg-[#F7C948]'
                              }`}
                            />
                            <span className="truncate text-sm font-extrabold text-[#111614]">
                              {trade.type} {trade.symbol}
                            </span>
                            <span className="font-mono-nums text-[11px] font-semibold text-[#7A827D]">
                              {trade.lots}
                            </span>
                          </div>
                          <p className="mt-0.5 pl-4 text-xs text-[#6B726D]">
                            Closed {formatRelativeTime(trade.closeTime, nowMs)}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 font-mono-nums text-sm font-extrabold ${
                            isProfit ? 'text-[#0B5B37]' : 'text-[#C93B2B]'
                          }`}
                        >
                          {formatSignedTradeMoney(trade.profit ?? 0)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl bg-[#FAF7F0] px-4 py-8 text-center text-xs text-[#6B726D]">
                  No closed trades logged yet from {trader.mt5Server}.
                </div>
              )}
            </section>
          </div>

          {/* ── COPIER REVIEWS SECTION ── */}
          <section className="mt-5 rounded-3xl border border-[#E7E1D3] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-[#111614]">
                  Copier reviews
                </h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-[#6B726D]">
                  {avgRating ? (
                    <>
                      <span className="inline-flex items-center gap-1 font-mono-nums font-extrabold text-[#111614]">
                        <Star className="size-3.5 fill-[#F7C948] text-[#F7C948]" />
                        {avgRating}
                      </span>
                      <span>
                        · {reviewsList.length}{' '}
                        {reviewsList.length === 1 ? 'review' : 'reviews'}
                      </span>
                    </>
                  ) : (
                    <span>No copier reviews yet</span>
                  )}
                </div>
              </div>

              {isCopier && (
                <button
                  type="button"
                  onClick={() => setIsReviewModalOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-[#FAF7F0] px-4 text-xs font-bold text-[#111614] transition-colors hover:border-[#0B5B37]/40 hover:text-[#0B5B37] cursor-pointer"
                >
                  <PenSquare className="size-3.5 text-[#0B5B37]" />
                  <span>Write a review</span>
                </button>
              )}
            </div>

            {reviewsList.length > 0 ? (
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {reviewsList.slice(0, 4).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl bg-[#FAF7F0] p-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-extrabold text-[#111614]">{rev.author}</span>
                        <span className="ml-2 text-[11px] font-semibold text-[#0B5B37]">
                          {rev.verifiedDuration}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`size-3 ${
                              i < rev.rating
                                ? 'fill-[#F7C948] text-[#F7C948]'
                                : 'text-[#D6CFC0]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-2 leading-relaxed text-[#4F5852]">
                      &ldquo;{rev.comment}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-[#FAF7F0] px-4 py-4 text-xs text-[#6B726D]">
                <MessageSquare className="size-4 shrink-0 text-[#0B5B37]" />
                <span>
                  Reviews from verified copiers following {trader.traderName} will appear here.
                </span>
              </div>
            )}
          </section>

          {/* ── DESKTOP BOTTOM CTA BANNER (Copy Traders only) ── */}
          {(canSubscribeNow || (isCopier && isAlreadyCopying)) && (
            <section
              className={`mt-6 hidden items-center justify-between gap-4 rounded-3xl border-[1.5px] p-6 md:flex ${
                isAlreadyCopying
                  ? 'border-[#E7E1D3] bg-white'
                  : 'border-[#0B5B37]/35 bg-[#EBF5EF]'
              }`}
            >
              <div>
                <h2 className="text-lg font-extrabold text-[#111614]">
                  {isAlreadyCopying
                    ? `You're copying ${trader.traderName}`
                    : `Ready to copy ${trader.traderName}?`}
                </h2>
                <p className="mt-0.5 text-xs text-[#4F5852]">
                  {isAlreadyCopying
                    ? `Active on MT5 #${primaryActiveSub?.mt5Login}${
                        activeExpiryLabel ? ` · Paid through ${activeExpiryLabel}` : ''
                      }. You can stop copying at any time.`
                    : 'Your agent will open and close the same trades on your MT5 automatically.'}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                {!isAlreadyCopying &&
                  !accountsLoading &&
                  accountsData !== undefined &&
                  maxAgents === 0 && (
                    <button
                      type="button"
                      onClick={() => setIsAgentModalOpen(true)}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#F7C948] px-5 text-xs font-extrabold text-[#111614] transition-colors hover:bg-[#EFC03B] cursor-pointer"
                    >
                      <Bot className="size-4" />
                      <span>Get an agent (${agentPrice}/mo)</span>
                    </button>
                  )}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={handlePrimaryCtaClick}
                  className={`inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-extrabold shadow-xs transition-colors cursor-pointer ${
                    isAlreadyCopying
                      ? 'border border-[#F5C6C2] bg-[#FDF1F1] text-[#C93B2B] hover:bg-[#C93B2B] hover:text-white'
                      : 'bg-[#0B5B37] text-white hover:bg-[#09472B]'
                  }`}
                >
                  {isAlreadyCopying ? (
                    <>
                      <Square className="size-3.5 fill-current" />
                      <span>Stop copying</span>
                    </>
                  ) : (
                    <span>Copy {trader.traderName}</span>
                  )}
                </motion.button>
              </div>
            </section>
          )}

          <p className="mt-8 text-center text-[11px] text-[#7A827D]">
            Past results do not promise future results. Trading has risk. You can lose money.
          </p>
        </main>

        {/* ── MOBILE STICKY BOTTOM COPY BAR (Copy Traders only — sits cleanly above mobile nav) ── */}
        {isCopier && (
          <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 border-t border-[#EAE4D7] bg-[#FAF7F0] px-4 py-3 md:hidden">
            <motion.button
              type="button"
              whileTap={
                isAlreadyCopying || canSubscribeNow
                  ? { scale: 0.98 }
                  : undefined
              }
              disabled={!isAlreadyCopying && !canSubscribeNow}
              onClick={handlePrimaryCtaClick}
              className={`flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-extrabold shadow-sm transition-colors cursor-pointer ${
                isAlreadyCopying
                  ? 'bg-[#C93B2B] text-white hover:bg-[#A82D20]'
                  : 'bg-[#0B5B37] text-white hover:bg-[#09472B] disabled:bg-[#C6D1CA]'
              }`}
            >
              {isAlreadyCopying ? (
                <>
                  <Square className="size-3.5 fill-current" />
                  <span>Stop copying</span>
                </>
              ) : trader.verifiedStatus === 'VERIFIED' ? (
                <span>Copy {trader.traderName}</span>
              ) : (
                <span>Not open for copying</span>
              )}
            </motion.button>
            <p className="mt-1.5 text-center text-[11px] text-[#6B726D]">
              {isAlreadyCopying
                ? `Copying${activeExpiryLabel ? ` · Paid until ${activeExpiryLabel}` : ''} · Sync Agent stays active`
                : `Uses 1 agent · $${agentPrice} a month · Trading has risk`}
            </p>
          </div>
        )}

        {/* Write a Review Modal (Copy Traders only) */}
        {isCopier && (
          <LeaderReviewModal
            isOpen={isReviewModalOpen}
            onClose={() => setIsReviewModalOpen(false)}
            traderName={trader.traderName}
            rating={reviewRating}
            onRatingChange={setReviewRating}
            comment={reviewComment}
            onCommentChange={setReviewComment}
            isSubmitting={submitReviewMutation.isPending}
            onSubmit={handleAddReview}
          />
        )}

        {/* Subscribe Drawer (Copy Traders only) */}
        {isCopier && (
          <SubscribeDrawer
            strategy={trader}
            isOpen={isSubscribeOpen}
            onClose={() => setIsSubscribeOpen(false)}
            onSuccess={() => {
              refetchAccounts();
              router.push('/wallet');
            }}
          />
        )}

        {/* Stop Copying Confirmation Modal (Copy Traders only) */}
        {isCopier && (
          <StopCopyingModal
            isOpen={isStopModalOpen}
            onClose={() => setIsStopModalOpen(false)}
            traderName={trader.traderName}
            monthlyPrice={trader.monthlyPrice}
            activeSubscriptions={activeSubscriptionsForTrader}
            openPositions={openPositions}
            onConfirmStop={handleConfirmStopCopying}
          />
        )}

        {/* Buy Sync Agent Modal (Copy Traders only) */}
        {isCopier && (
          <BuySyncAgentModal
            isOpen={isAgentModalOpen}
            onClose={() => setIsAgentModalOpen(false)}
            agentPrice={agentPrice}
            onPurchased={() => {
              refetchAccounts();
            }}
          />
        )}

        <NotificationDrawer
          isOpen={isNotificationOpen}
          onClose={() => setIsNotificationOpen(false)}
        />
        <LiveReplicationToast />
      </div>
    </MotionConfig>
  );
}
