'use client';

import React, { useState, use, Suspense } from 'react';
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
} from 'lucide-react';

interface PageProps {
  params: Promise<{ id: string }>;
}

function TraderProfileContent({ paramsPromise }: { paramsPromise: Promise<{ id: string }> }) {
  const router = useRouter();
  const resolvedParams = use(paramsPromise);
  const traderId = resolvedParams.id;

  const { strategies } = useTrading();
  const { user } = useAuth();

  // Find trader from DB strategies or benchmark dataset
  const dbTrader = strategies.find((s) => s.id === traderId);
  const benchmarkTrader = BENCHMARK_STRATEGIES.find((s) => s.id === traderId);
  const trader: TraderStrategy | undefined = dbTrader || benchmarkTrader || BENCHMARK_STRATEGIES[0];

  const [activeTab, setActiveTab] = useState<'overview' | 'trades' | 'reviews'>('overview');
  const [isSubscribeOpen, setIsSubscribeOpen] = useState(false);

  // Reviews state with support for user submitting a new review
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewsList, setReviewsList] = useState<CopierReview[]>(
    trader.reviews || [
      {
        id: 'rev_1',
        author: 'Tunde O.',
        verifiedDuration: 'Copying for 3 months',
        rating: 5,
        date: '3 days ago',
        comment: 'Very disciplined risk management on Gold scalps. Cuts losses quickly and lets winning trades run to take profit. Up 28% on my account this month!',
      },
      {
        id: 'rev_2',
        author: 'David M.',
        verifiedDuration: 'Copying for 5 months',
        rating: 5,
        date: '1 week ago',
        comment: 'Zero martingale or crazy grid strategies. Replicates to my MT5 terminal within milliseconds. One of the few genuine traders out there.',
      },
      {
        id: 'rev_3',
        author: 'Sarah Jenkins',
        verifiedDuration: 'Copying for 1 month',
        rating: 4,
        date: '2 weeks ago',
        comment: 'Had one losing day early on, but recovered steadily with high R:R setups. The investor password transparency is why I joined.',
      },
    ]
  );

  // Trade history
  const tradesList: ClosedTrade[] = trader.recentTrades || [
    { id: 't1', symbol: 'XAUUSD', type: 'BUY', lots: 1.0, openPrice: 2652.4, closePrice: 2658.2, profit: 580.0, closeTime: '2 hours ago' },
    { id: 't2', symbol: 'US30', type: 'SELL', lots: 0.5, openPrice: 43210.0, closePrice: 43120.0, profit: 450.0, closeTime: 'Yesterday, 18:30' },
    { id: 't3', symbol: 'EURUSD', type: 'BUY', lots: 1.0, openPrice: 1.0850, closePrice: 1.0838, profit: -120.0, closeTime: '2 days ago' },
  ];

  // Latest trade identification
  const lastTrade: ClosedTrade = trader.lastTrade || tradesList[0];
  const isLastTradeProfit = lastTrade.profit >= 0;

  const handleSidebarNav = (tab: DashboardTab) => {
    router.push('/dashboard');
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;

    const newRev: CopierReview = {
      id: `rev_${Date.now()}`,
      author: user?.name || 'Verified Copier',
      verifiedDuration: 'Active Copier',
      rating: reviewRating,
      date: 'Just now',
      comment: reviewComment.trim(),
    };

    setReviewsList([newRev, ...reviewsList]);
    setReviewComment('');
    setIsReviewModalOpen(false);
  };

  return (
    <div className="min-h-screen surface-base text-theme-primary font-sans flex flex-col lg:flex-row">
      {/* ── SIDEBAR NAVIGATION (CONSISTENT WITH DASHBOARD) ── */}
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
              href="/dashboard"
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
                  {trader.traderName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-lg font-bold text-theme-primary tracking-tight">
                      {trader.traderName}
                    </h1>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold badge-profit flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3 text-profit" />
                      Verified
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
                      {trader.subscribersCount} Copiers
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

          {/* ── 🌟 LATEST TRADE RESULT (PROFIT OR LOSS HIGHLIGHT) ── */}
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
                    <span className="text-theme-muted text-[11px]">&bull; {lastTrade.closeTime}</span>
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
                  {isLastTradeProfit ? `+$${lastTrade.profit.toFixed(2)}` : `-$${Math.abs(lastTrade.profit).toFixed(2)}`}
                </span>
                <span className="text-[10px] text-theme-muted font-mono-nums">Net P/L</span>
              </div>
            </div>
          </div>

          {/* ── KEY PERFORMANCE METRICS GRID ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                Win Rate
              </span>
              <span className="text-xl font-bold font-mono-nums text-profit mt-1 block">
                {trader.winRatePercent?.toFixed(1) || '84.2'}%
              </span>
              <span className="text-[10px] text-theme-muted">Accuracy rate</span>
            </div>

            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                30D Return
              </span>
              <span className="text-xl font-bold font-mono-nums text-profit mt-1 block">
                +{trader.gainPercent?.toFixed(1) || '240.0'}%
              </span>
              <span className="text-[10px] text-theme-muted">Verified gain</span>
            </div>

            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                Max Drawdown
              </span>
              <span className="text-xl font-bold font-mono-nums text-theme-primary mt-1 block">
                {trader.drawdownPercent?.toFixed(1) || '4.5'}%
              </span>
              <span className="text-[10px] text-theme-muted">Risk limit</span>
            </div>

            <div className="surface-card rounded-xl p-3.5 border border-theme-subtle">
              <span className="text-[10px] uppercase font-semibold text-theme-muted block">
                Total Trades
              </span>
              <span className="text-xl font-bold font-mono-nums text-cyan mt-1 block">
                {trader.totalTrades || 320}
              </span>
              <span className="text-[10px] text-theme-muted">Closed orders</span>
            </div>
          </div>

          {/* ── 📈 INTERACTIVE EQUITY GROWTH CURVE CHART ── */}
          <EquityGrowthChart gainPercent={trader.gainPercent || 348.5} />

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
                  {trader.description}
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
                      4.9 / 5.0 Rating from Active Copiers
                    </span>
                  </div>
                  <button
                    onClick={() => setActiveTab('reviews')}
                    className="text-xs font-semibold text-profit hover:underline cursor-pointer"
                  >
                    View all {reviewsList.length} reviews &rarr;
                  </button>
                </div>
                <div className="surface-elevated rounded-xl p-3 text-xs text-theme-secondary italic border-l-2 border-profit">
                  &ldquo;{reviewsList[0].comment}&rdquo;
                  <span className="block mt-1 text-[10px] text-theme-muted not-italic font-semibold">
                    &mdash; {reviewsList[0].author} ({reviewsList[0].verifiedDuration})
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 2: RECENT CLOSED TRADES ── */}
          {activeTab === 'trades' && (
            <div className="space-y-3 animate-fade-in text-xs">
              <div className="flex items-center justify-between text-theme-muted pb-1 text-[11px]">
                <span>Audited MT5 Trade Ledger</span>
                <span>Showing last {tradesList.length} trades</span>
              </div>

              <div className="surface-card rounded-2xl border border-theme-subtle divide-y divide-theme-subtle overflow-hidden">
                {tradesList.map((tr) => {
                  const isProfit = tr.profit >= 0;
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
                            Entry: {tr.openPrice} &rarr; Exit: {tr.closePrice} &bull; {tr.closeTime}
                          </span>
                        </div>
                      </div>

                      <div className="text-left sm:text-right">
                        <span
                          className={`font-bold font-mono-nums text-sm block leading-tight ${
                            isProfit ? 'text-profit' : 'text-loss'
                          }`}
                        >
                          {isProfit ? `+$${tr.profit.toFixed(2)}` : `-$${Math.abs(tr.profit).toFixed(2)}`}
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
            </div>
          )}

          {/* ── TAB 3: COPIER REVIEWS ("What people are saying") ── */}
          {activeTab === 'reviews' && (
            <div className="space-y-3 animate-fade-in text-xs">
              <div className="surface-card rounded-2xl p-4 border border-theme-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-bold font-mono-nums text-theme-primary">
                      4.9
                    </span>
                    <div className="flex text-warning">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-warning" />
                      ))}
                    </div>
                    <span className="text-[11px] font-bold text-profit ml-1">100% Verified Copiers</span>
                  </div>
                  <p className="text-[11px] text-theme-muted mt-0.5">
                    Reviews from verified traders with active MT5 accounts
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
                    Join {trader.subscribersCount} Copiers
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {reviewsList.map((rev) => (
                  <div
                    key={rev.id}
                    className="surface-card rounded-xl p-4 border border-theme-subtle space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg surface-elevated flex items-center justify-center font-bold text-xs text-theme-primary">
                          {rev.author.slice(0, 1)}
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
                          {[...Array(rev.rating)].map((_, i) => (
                            <Star key={i} className="w-3 h-3 fill-warning" />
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
                  onClick={() => setIsReviewModalOpen(false)}
                  className="px-4 py-2 rounded-xl surface-elevated text-theme-muted hover:text-theme-primary cursor-pointer font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl btn-cta text-xs font-bold cursor-pointer shadow-md"
                >
                  Post Review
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
