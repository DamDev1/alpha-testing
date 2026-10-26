'use client';

import React, { useState, useEffect, use, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTrading } from '@/context/TradingContext';
import { useAuth } from '@/context/AuthContext';
import { BENCHMARK_STRATEGIES } from '@/lib/traderData';
import { TraderStrategy, ClosedTrade, CopierReview } from '@/types';
import DashboardSidebar, { DashboardTab } from '@/components/dashboard/Sidebar';
import SubscribeDrawer from '@/components/dashboard/SubscribeDrawer';
import EquityGrowthChart from '@/components/dashboard/EquityGrowthChart';
import LiveReplicationToast from '@/components/dashboard/LiveReplicationToast';

import {
  ArrowLeft,
  ShieldCheck,
  Zap,
  Users,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Star,
  MessageSquare,
  Server,
  PenSquare,
  X,
  AlertCircle,
  Activity,
} from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

function TraderProfileContent({ paramsPromise }: { paramsPromise: Promise<{ id: string }> }) {
  const router = useRouter();
  const resolvedParams = use(paramsPromise);
  const traderId = resolvedParams.id;

  const { strategies, refreshData } = useTrading();
  const { user } = useAuth();

  // Find trader from loaded strategies context or benchmark dataset
  const dbTrader = strategies.find((s) => s.id === traderId);
  const benchmarkTrader = BENCHMARK_STRATEGIES.find((s) => s.id === traderId);

  const [directTrader, setDirectTrader] = useState<TraderStrategy | null>(null);
  const [loadingDirect, setLoadingDirect] = useState(false);

  useEffect(() => {
    // If not found in context yet, fetch directly from MongoDB backend API
    if (!dbTrader && !benchmarkTrader) {
      setLoadingDirect(true);
      fetch(`/api/strategies/${traderId}`)
        .then((res) => {
          if (res.ok) return res.json();
          throw new Error('Strategy not found');
        })
        .then((data) => {
          if (data.strategy) {
            setDirectTrader(data.strategy);
          }
        })
        .catch(() => {
          // Trader not found
        })
        .finally(() => setLoadingDirect(false));
    }
  }, [traderId, dbTrader, benchmarkTrader]);

  const trader: TraderStrategy | undefined = dbTrader || directTrader || benchmarkTrader;

  const [activeTab, setActiveTab] = useState<'overview' | 'trades' | 'reviews'>('overview');
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);

  // Reviews state with real data from database
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewsList, setReviewsList] = useState<CopierReview[]>([]);

  useEffect(() => {
    if (trader?.reviews) {
      setReviewsList(trader.reviews);
    } else {
      setReviewsList([]);
    }
  }, [trader]);

  // Real trade history from MT5 audited ledger
  const tradesList: ClosedTrade[] = trader?.recentTrades || [];
  const lastTrade: ClosedTrade | null = trader?.lastTrade || (tradesList.length > 0 ? tradesList[0] : null);
  const isLastTradeProfit = lastTrade ? (lastTrade.profit ?? 0) >= 0 : true;

  // Real review metrics
  const avgRating = reviewsList.length > 0
    ? (reviewsList.reduce((acc, r) => acc + r.rating, 0) / reviewsList.length).toFixed(1)
    : null;

  const handleSidebarNav = (tab: DashboardTab) => {
    router.push('/dashboard');
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim() || !trader) return;

    setIsSubmittingReview(true);
    const newRev: CopierReview = {
      id: `rev_${Date.now()}`,
      author: user?.name || 'Verified Copier',
      verifiedDuration: 'Active Copier',
      rating: reviewRating,
      date: 'Just now',
      comment: reviewComment.trim(),
    };

    // Optimistic UI update
    setReviewsList((prev) => [newRev, ...prev]);
    setReviewComment('');
    setIsReviewModalOpen(false);

    try {
      const res = await fetch(`/api/strategies/${trader.id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: user?.name || 'Verified Copier',
          rating: reviewRating,
          comment: newRev.comment,
          verifiedDuration: 'Active Copier',
        }),
      });

      if (res.ok) {
        refreshData();
      }
    } catch (err) {
      console.error('Failed to save review to database:', err);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Loading state
  if (loadingDirect && !trader) {
    return (
      <div className="min-h-screen surface-base flex flex-col items-center justify-center text-xs text-theme-muted gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-theme-subtle border-t-[var(--profit)] animate-spin" />
        <span>Loading verified strategy profile...</span>
      </div>
    );
  }

  // Not found state
  if (!trader) {
    return (
      <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
        <DashboardSidebar currentTab="browse" setCurrentTab={handleSidebarNav} />
        <main className="flex-1 lg:ml-64 pt-16 lg:pt-0 min-h-screen flex flex-col items-center justify-center p-6 text-center">
          <div className="surface-card rounded-2xl p-8 border border-theme-subtle max-w-md w-full space-y-4">
            <AlertCircle className="w-10 h-10 text-theme-muted mx-auto opacity-50" />
            <h2 className="text-base font-bold text-theme-primary">Strategy Not Found</h2>
            <p className="text-xs text-theme-muted">
              The strategy you requested could not be located in the verified database ledger.
            </p>
            <Link
              href="/browse-traders"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-cta text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Browse All Traders</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION ── */}
      <DashboardSidebar
        currentTab="browse"
        setCurrentTab={handleSidebarNav}
      />

      {/* ── MAIN CONTENT AREA ── */}
      <main className="flex-1 lg:ml-64 pt-16 lg:pt-0 min-h-screen flex flex-col">
        <div className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-5 animate-fade-in">
          
          {/* Breadcrumb & Navigation */}
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/browse-traders"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-theme-muted hover:text-theme-primary transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Browse Traders</span>
            </Link>

            <span className="px-2.5 py-0.5 rounded-full surface-elevated text-[11px] font-semibold text-theme-muted flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--profit)] animate-pulse" />
              MT5 Audited Profile
            </span>
          </div>

          {/* ── HERO PROFILE CARD ── */}
          <div className="surface-card rounded-2xl p-5 border border-theme-subtle shadow-lg">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#00f576] to-[#00e5ff] flex items-center justify-center font-black text-sm text-black shrink-0 shadow-md">
                  {trader.traderName ? trader.traderName.slice(0, 2).toUpperCase() : 'TR'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-bold text-theme-primary tracking-tight">
                      {trader.traderName}
                    </h1>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-profit flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-profit" />
                      {trader.verifiedStatus === 'VERIFIED' ? 'Verified' : 'Pending Review'}
                    </span>
                  </div>
                  <p className="text-xs text-theme-muted mt-0.5">{trader.strategyTitle}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-[11px] text-theme-muted">
                    <span className="flex items-center gap-1 font-mono-nums">
                      <Server className="w-3 h-3 text-cyan" />
                      {trader.mt5Server}
                    </span>
                    <span>&bull;</span>
                    <span className="flex items-center gap-1 font-mono-nums">
                      <Users className="w-3 h-3 text-profit" />
                      {trader.subscribersCount ?? 0} Copiers
                    </span>
                  </div>
                </div>
              </div>

              {/* Price & CTA */}
              <div className="flex items-center justify-between sm:justify-end gap-4 pt-3 sm:pt-0 border-t sm:border-t-0 border-theme-subtle">
                <div className="text-left sm:text-right">
                  <span className="text-xl font-black font-mono-nums text-theme-primary">
                    ${trader.monthlyPrice}
                  </span>
                  <span className="text-xs text-theme-muted"> /mo</span>
                  <span className="text-[10px] text-theme-muted block">Cancel anytime</span>
                </div>

                <button
                  onClick={() => setIsSubscribeOpen(true)}
                  className="px-5 py-2.5 rounded-xl btn-cta text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md hover:scale-[1.02] active:scale-[0.98] transition-transform shrink-0"
                >
                  <Zap className="w-3.5 h-3.5" />
                  Subscribe
                </button>
              </div>

            </div>
          </div>

          {/* ── 🌟 LATEST TRADE RESULT (REAL MT5 AUDITED DATA) ── */}
          {lastTrade ? (
            <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-surface)]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] uppercase font-bold tracking-wider text-theme-muted flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-cyan" />
                  Latest Closed Trade Result
                </span>

                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase font-mono-nums flex items-center gap-1 ${
                    isLastTradeProfit ? 'badge-profit' : 'badge-loss'
                  }`}
                >
                  {isLastTradeProfit ? (
                    <>
                      <ArrowUpRight className="w-3 h-3 text-profit" />
                      PROFIT
                    </>
                  ) : (
                    <>
                      <ArrowDownRight className="w-3 h-3 text-loss" />
                      LOSS
                    </>
                  )}
                </span>
              </div>

              <div className="surface-elevated rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                      isLastTradeProfit ? 'badge-profit text-profit' : 'badge-loss text-loss'
                    }`}
                  >
                    {lastTrade.type}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold font-mono-nums text-theme-primary">
                        {lastTrade.symbol}
                      </span>
                      <span className="text-theme-muted font-mono-nums text-xs">
                        {lastTrade.lots} Lots
                      </span>
                      {lastTrade.closeTime && (
                        <span className="text-theme-muted text-[11px]">&bull; {lastTrade.closeTime}</span>
                      )}
                    </div>
                    <div className="text-[11px] text-theme-muted font-mono-nums mt-0.5">
                      Entry: {lastTrade.openPrice} &rarr; Exit: {lastTrade.closePrice}
                    </div>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span
                    className={`text-base font-black font-mono-nums block leading-tight ${
                      isLastTradeProfit ? 'text-profit' : 'text-loss'
                    }`}
                  >
                    {isLastTradeProfit
                      ? `+$${(lastTrade.profit ?? 0).toFixed(2)}`
                      : `-$${Math.abs(lastTrade.profit ?? 0).toFixed(2)}`}
                  </span>
                  <span className="text-[10px] text-theme-muted font-mono-nums">Net P/L</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="surface-card rounded-2xl p-4 sm:p-5 border border-theme-subtle bg-gradient-to-r from-[var(--bg-elevated)] to-[var(--bg-surface)]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] uppercase font-bold tracking-wider text-theme-muted flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-cyan" />
                  Latest Closed Trade Result
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono-nums surface-elevated text-theme-muted">
                  Awaiting Execution
                </span>
              </div>
              <div className="surface-elevated rounded-xl p-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg surface-base flex items-center justify-center font-bold text-xs text-theme-muted">
                    MT5
                  </div>
                  <div>
                    <p className="font-semibold text-theme-primary">No closed trades recorded yet</p>
                    <p className="text-[11px] text-theme-muted">
                      Closed positions from {trader.mt5Server} will automatically log here in real time.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── KEY PERFORMANCE METRICS GRID (REAL AUDITED DATA) ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                Win Rate
              </span>
              <span className="text-xl font-bold font-mono-nums text-profit mt-1 block">
                {trader.winRatePercent !== undefined && trader.winRatePercent !== null
                  ? `${trader.winRatePercent.toFixed(1)}%`
                  : '0.0%'}
              </span>
              <span className="text-[10px] text-theme-muted">Accuracy rate</span>
            </div>

            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                All-Time Gain
              </span>
              <span
                className={`text-xl font-bold font-mono-nums mt-1 block ${
                  (trader.gainPercent ?? 0) >= 0 ? 'text-profit' : 'text-loss'
                }`}
              >
                {(trader.gainPercent ?? 0) >= 0
                  ? `+${(trader.gainPercent ?? 0).toFixed(1)}%`
                  : `${(trader.gainPercent ?? 0).toFixed(1)}%`}
              </span>
              <span className="text-[10px] text-theme-muted">Verified gain</span>
            </div>

            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                Max Drawdown
              </span>
              <span className="text-xl font-bold font-mono-nums text-theme-primary mt-1 block">
                {trader.drawdownPercent !== undefined && trader.drawdownPercent !== null
                  ? `${trader.drawdownPercent.toFixed(1)}%`
                  : '0.0%'}
              </span>
              <span className="text-[10px] text-theme-muted">Risk limit</span>
            </div>

            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                Total Trades
              </span>
              <span className="text-xl font-bold font-mono-nums text-cyan mt-1 block">
                {trader.totalTrades ?? 0}
              </span>
              <span className="text-[10px] text-theme-muted">Closed orders</span>
            </div>
          </div>

          {/* ── 📈 INTERACTIVE EQUITY GROWTH CURVE CHART ── */}
          <EquityGrowthChart
            gainPercent={trader.gainPercent ?? 0}
            initialBalance={trader.balance || 1000}
            winRatePercent={trader.winRatePercent}
            drawdownPercent={trader.drawdownPercent}
            totalTrades={trader.totalTrades ?? 0}
          />

          {/* ── TABS ── */}
          <div className="flex border-b border-theme-subtle text-xs font-bold gap-6">
            <button
              onClick={() => setActiveTab('overview')}
              className={`py-2.5 border-b-2 cursor-pointer transition-colors ${
                activeTab === 'overview'
                  ? 'border-[var(--profit)] text-theme-primary'
                  : 'border-transparent text-theme-muted hover:text-theme-primary'
              }`}
            >
              Strategy & Rules
            </button>
            <button
              onClick={() => setActiveTab('trades')}
              className={`py-2.5 border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 ${
                activeTab === 'trades'
                  ? 'border-[var(--profit)] text-theme-primary'
                  : 'border-transparent text-theme-muted hover:text-theme-primary'
              }`}
            >
              <span>Recent Trades</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono-nums bg-[var(--bg-elevated)]">
                {tradesList.length}
              </span>
            </button>
            <button
              onClick={() => setActiveTab('reviews')}
              className={`py-2.5 border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 ${
                activeTab === 'reviews'
                  ? 'border-[var(--profit)] text-theme-primary'
                  : 'border-transparent text-theme-muted hover:text-theme-primary'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Copier Reviews</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono-nums badge-profit">
                {reviewsList.length}
              </span>
            </button>
          </div>

          {/* ── TAB 1: OVERVIEW & RULES ── */}
          {activeTab === 'overview' && (
            <div className="space-y-4 animate-fade-in text-xs">
              <div className="surface-card rounded-2xl p-5 border border-theme-subtle space-y-3">
                <h3 className="text-[11px] uppercase font-bold text-theme-muted tracking-wider">
                  About Strategy & Trading Style
                </h3>
                <p className="text-theme-secondary leading-relaxed">
                  {trader.description || 'Verified quantitative MT5 execution strategy.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                  <div className="surface-elevated rounded-xl p-3">
                    <span className="text-[10px] text-theme-muted uppercase font-semibold block">
                      Execution Mode
                    </span>
                    <span className="font-bold text-theme-primary mt-0.5 block">
                      Sub-millisecond Replicate
                    </span>
                  </div>
                  <div className="surface-elevated rounded-xl p-3">
                    <span className="text-[10px] text-theme-muted uppercase font-semibold block">
                      Stop Loss Policy
                    </span>
                    <span className="font-bold text-profit mt-0.5 block">
                      Hard SL on every trade
                    </span>
                  </div>
                  <div className="surface-elevated rounded-xl p-3">
                    <span className="text-[10px] text-theme-muted uppercase font-semibold block">
                      Investor Password
                    </span>
                    <span className="font-bold text-cyan mt-0.5 block">
                      Read-Only Audited
                    </span>
                  </div>
                </div>
              </div>

              {/* Reviews Highlight */}
              <div className="surface-card rounded-2xl p-4 border border-theme-subtle space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 text-warning fill-warning" />
                    <span className="text-xs font-bold text-theme-primary">
                      {avgRating
                        ? `${avgRating} / 5.0 Rating from Active Copiers`
                        : 'New Strategy — No ratings yet'}
                    </span>
                  </div>
                  {reviewsList.length > 0 && (
                    <button
                      onClick={() => setActiveTab('reviews')}
                      className="text-xs font-semibold text-profit hover:underline cursor-pointer"
                    >
                      View all {reviewsList.length} reviews &rarr;
                    </button>
                  )}
                </div>

                {reviewsList.length > 0 ? (
                  <div className="surface-elevated rounded-xl p-3 text-xs text-theme-secondary italic border-l-2 border-profit">
                    &ldquo;{reviewsList[0].comment}&rdquo;
                    <span className="block mt-1 text-[10px] text-theme-muted not-italic font-semibold">
                      &mdash; {reviewsList[0].author} ({reviewsList[0].verifiedDuration})
                    </span>
                  </div>
                ) : (
                  <div className="surface-elevated rounded-xl p-3 text-xs text-theme-muted">
                    Be the first active copier to subscribe and share your audited trading experience.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── TAB 2: RECENT CLOSED TRADES ── */}
          {activeTab === 'trades' && (
            <div className="space-y-3 animate-fade-in text-xs">
              <div className="flex items-center justify-between text-theme-muted pb-1 text-[11px]">
                <span>Audited MT5 Trade Ledger</span>
                <span>Showing {tradesList.length} trades</span>
              </div>

              {tradesList.length > 0 ? (
                <div className="surface-card rounded-2xl border border-theme-subtle divide-y divide-theme-subtle overflow-hidden">
                  {tradesList.map((tr) => {
                    const isProfit = (tr.profit ?? 0) >= 0;
                    return (
                      <div
                        key={tr.id}
                        className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[var(--bg-elevated)]/40 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-[10px] shrink-0 ${
                              isProfit ? 'badge-profit text-profit' : 'badge-loss text-loss'
                            }`}
                          >
                            {tr.type}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold font-mono-nums text-theme-primary text-xs">
                                {tr.symbol}
                              </span>
                              <span className="text-theme-muted font-mono-nums text-[11px]">
                                {tr.lots} Lots
                              </span>
                            </div>
                            <span className="text-theme-muted font-mono-nums text-[10px] block mt-0.5">
                              Entry: {tr.openPrice} &rarr; Exit: {tr.closePrice} {tr.closeTime ? `• ${tr.closeTime}` : ''}
                            </span>
                          </div>
                        </div>

                        <div className="text-left sm:text-right">
                          <span
                            className={`font-bold font-mono-nums text-sm block leading-tight ${
                              isProfit ? 'text-profit' : 'text-loss'
                            }`}
                          >
                            {isProfit
                              ? `+$${(tr.profit ?? 0).toFixed(2)}`
                              : `-$${Math.abs(tr.profit ?? 0).toFixed(2)}`}
                          </span>
                          <span
                            className={`text-[9px] uppercase font-bold px-1.5 py-0.2 rounded inline-block font-mono-nums mt-0.5 ${
                              isProfit ? 'badge-profit' : 'badge-loss'
                            }`}
                          >
                            {isProfit ? 'PROFIT' : 'LOSS'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="surface-card rounded-2xl p-8 border border-theme-subtle text-center space-y-2">
                  <Clock className="w-8 h-8 text-theme-muted mx-auto opacity-40" />
                  <h4 className="text-sm font-bold text-theme-primary">No Closed Trades Yet</h4>
                  <p className="text-xs text-theme-muted max-w-sm mx-auto">
                    As soon as this strategy executes and closes orders on {trader.mt5Server}, they will appear in this audited ledger.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── TAB 3: COPIER REVIEWS ── */}
          {activeTab === 'reviews' && (
            <div className="space-y-3 animate-fade-in text-xs">
              <div className="surface-card rounded-2xl p-4 border border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    {reviewsList.length > 0 ? (
                      <>
                        <span className="text-xl font-bold font-mono-nums text-theme-primary">
                          {avgRating}
                        </span>
                        <div className="flex text-warning">
                          {[...Array(5)].map((_, i) => (
                            <Star
                              key={i}
                              className={`w-3.5 h-3.5 ${
                                i < Math.round(Number(avgRating))
                                  ? 'fill-warning text-warning'
                                  : 'text-theme-muted'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-bold text-profit ml-1">
                          {reviewsList.length} Verified Review{reviewsList.length > 1 ? 's' : ''}
                        </span>
                      </>
                    ) : (
                      <span className="text-sm font-bold text-theme-muted">
                        No reviews yet
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-theme-muted mt-0.5">
                    Audited feedback from copiers replicating this strategy
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsReviewModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl surface-elevated text-theme-primary hover:text-profit text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-theme-subtle"
                  >
                    <PenSquare className="w-3.5 h-3.5 text-profit" />
                    <span>Write a Review</span>
                  </button>

                  <button
                    onClick={() => setIsSubscribeOpen(true)}
                    className="px-3.5 py-2 rounded-xl btn-cta text-[11px] font-bold cursor-pointer shadow-md shrink-0"
                  >
                    Join {trader.subscribersCount ?? 0} Copiers
                  </button>
                </div>
              </div>

              {reviewsList.length > 0 ? (
                <div className="space-y-2.5">
                  {reviewsList.map((rev) => (
                    <div
                      key={rev.id}
                      className="surface-card rounded-xl p-4 border border-theme-subtle space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg surface-elevated flex items-center justify-center font-bold text-xs text-theme-primary">
                            {rev.author ? rev.author.slice(0, 1).toUpperCase() : 'C'}
                          </div>
                          <div>
                            <span className="font-bold text-theme-primary block text-xs">
                              {rev.author}
                            </span>
                            <span className="text-[10px] text-profit font-semibold">
                              {rev.verifiedDuration}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="flex text-warning">
                            {[...Array(5)].map((_, i) => (
                              <Star
                                key={i}
                                className={`w-3 h-3 ${
                                  i < rev.rating ? 'fill-warning text-warning' : 'text-theme-muted'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[10px] text-theme-muted">{rev.date}</span>
                        </div>
                      </div>

                      <p className="text-theme-secondary leading-relaxed pl-9 text-xs">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="surface-card rounded-2xl p-8 border border-theme-subtle text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-theme-muted mx-auto opacity-40" />
                  <h4 className="text-sm font-bold text-theme-primary">No Copier Reviews Yet</h4>
                  <p className="text-xs text-theme-muted max-w-sm mx-auto">
                    Be the first verified subscriber to share your experience with this strategy.
                  </p>
                </div>
              )}
            </div>
          )}

        </div>
      </main>

      {/* ── WRITE A REVIEW MODAL ── */}
      {isReviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--bg-overlay)] backdrop-blur-md animate-fade-in">
          <div className="surface-card rounded-3xl w-full max-w-md p-6 border border-theme-subtle shadow-2xl space-y-4 animate-fade-in-up text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-theme-subtle">
              <div className="flex items-center gap-2">
                <PenSquare className="w-4 h-4 text-profit" />
                <h3 className="text-sm font-bold text-theme-primary">
                  Review {trader.traderName}
                </h3>
              </div>
              <button
                onClick={() => setIsReviewModalOpen(false)}
                className="p-1 rounded-lg surface-elevated text-theme-muted hover:text-theme-primary cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddReview} className="space-y-4">
              <div>
                <label className="text-[11px] font-semibold text-theme-muted uppercase tracking-wider block mb-1.5">
                  Rating (Stars)
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= reviewRating
                            ? 'text-warning fill-warning'
                            : 'text-theme-muted'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-theme-primary ml-2 font-mono-nums">
                    {reviewRating} of 5 Stars
                  </span>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-theme-muted uppercase tracking-wider block mb-1.5">
                  Your Copier Feedback
                </label>
                <textarea
                  rows={4}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share details on their stop-loss discipline, latency, risk management, and overall profitability..."
                  className="w-full px-3 py-2 rounded-xl border border-theme-subtle bg-[var(--bg-elevated)] text-xs text-theme-primary placeholder:text-theme-muted focus:outline-none focus:border-[var(--border-focus)] transition-colors"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmittingReview}
                  onClick={() => setIsReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl surface-elevated text-theme-muted hover:text-theme-primary cursor-pointer font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReview}
                  className="px-5 py-2 rounded-xl btn-cta text-xs font-bold cursor-pointer shadow-md disabled:opacity-50"
                >
                  {isSubmittingReview ? 'Posting...' : 'Post Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MT5 SUBSCRIBE DRAWER MODAL ── */}
      <SubscribeDrawer
        strategy={trader}
        isOpen={isSubscribeOpen}
        onClose={() => setIsSubscribeOpen(false)}
        onSuccess={() => {
          router.push('/dashboard');
        }}
      />

      {/* ── LIVE REPLICATION MICRO-TOAST ── */}
      <LiveReplicationToast />
    </div>
  );
}

export default function TraderProfilePage({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-screen surface-base flex items-center justify-center text-xs text-theme-muted">Loading strategy profile...</div>}>
      <TraderProfileContent paramsPromise={params} />
    </Suspense>
  );
}
